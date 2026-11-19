import { z } from 'zod'
import type {
  CreatePurchaseReturnInput, PurchaseReturnDetail, PurchaseReturnPage, PurchaseReturnSummary, ReturnableReceipt,
} from '@/api/contract'
import { api } from '@/api/client'
import { beAdjustmentCtx, toBeDocStatus } from '@/api/adapters/be-adjustment-adapter'
import { toFePurchaseReturnDetail } from '@/api/adapters/be-adjustment-to-fe'
import { toBePurchaseReturnCreate, type BeLotDrugResolver } from '@/api/adapters/be-adjustment-payload'
import { beExpenseCode, beExpenseId } from '@/api/adapters/be-goods-receipt-line-adapter'
import { BE_NO_EXPIRY, DEFAULT_LOT_NUMBER, NO_EXPIRY } from '@/lib/default-lot'
import { useAuthStore } from '@/stores/auth-store'
import {
  beAdjustmentDetail, beCancelAdjustment, beConfirmAdjustment, beCreateAdjustment, beFetchAllAdjustmentRows, beListAdjustmentRows,
  listRowAsDetail, NO_LINES_CTX, type BeAdjustmentListRow,
  beUpdateAdjustment,
} from './adjustments-be-api'
import type { PurchaseReturnsParams } from './use-purchase-returns'

/**
 * Nhánh BE của hook trả hàng nhập (đợt 6, R15): `/stock-adjustment` type `RETURN_TO_SUPPLIER`. Trả view FE đã map,
 * gồm tiền (giá trả, giảm giá, chi phí hoàn lại, NCC đã trả) và liên kết phiếu nhập gốc.
 */
const TYPE = 'RETURN_TO_SUPPLIER' as const

const filterOf = (p: PurchaseReturnsParams) => ({
  branchId: p.branchId,
  statuses: p.statuses?.map(toBeDocStatus),
  from: p.from,
  to: p.to,
  code: p.code,
  createdBy: p.createdBy,
  handlerIds: p.returnerIds,
  product: p.productQ,
  noteQ: p.noteQ,
  // Lọc chi phí: panel BE dùng id `be-exp-<mã>` → mã; BE khớp theo mã trong bản chụp.
  refundCodes: p.expenseTypeIds?.map(beExpenseCode),
  supplierQ: p.supplierQ,
  receiptQ: p.receiptQ,
  sort: p.sort,
})

/** Dòng danh sách BE → dòng bảng (không có `lines`; tiền phiếu có sẵn ở đầu phiếu). */
function toPurchaseReturnListItem(row: BeAdjustmentListRow): PurchaseReturnSummary {
  const { lines: _lines, itemNotes: _notes, ...head } = toFePurchaseReturnDetail(listRowAsDetail(row), NO_LINES_CTX)
  return { ...head, totalQty: row.totalQuantity ?? 0, itemCount: row._count?.items ?? 0 }
}

/** Một trang phiếu. Dòng tổng = tổng MỌI phiếu khớp lọc (BE `summary`, không tính phiếu huỷ); BE cũ thiếu → cộng trang. */
export async function bePurchaseReturnList(p: PurchaseReturnsParams): Promise<PurchaseReturnPage> {
  // F11: chỉ danh sách (tổng SL từ BE) — không tải chi tiết từng phiếu.
  const res = await beListAdjustmentRows(TYPE, { ...filterOf(p), page: p.page ?? 1, pageSize: p.pageSize ?? 15 })
  const items = res.rows.map(toPurchaseReturnListItem)
  const live = items.filter((i) => i.status !== 'cancelled')
  const sum = (key: 'goodsAmount' | 'discount' | 'refundExpense' | 'totalAmount' | 'supplierPaid' | 'totalQty') =>
    live.reduce((s, i) => s + i[key], 0)
  return {
    items, total: res.total, page: res.page, pageSize: res.pageSize,
    summary: res.summary ?? {
      goodsAmount: sum('goodsAmount'), discount: sum('discount'), refundExpense: sum('refundExpense'),
      totalAmount: sum('totalAmount'), supplierPaid: sum('supplierPaid'), totalQty: sum('totalQty'),
    },
  }
}

const beReturnableSchema = z.object({
  receiptId: z.string(),
  receiptCode: z.string(),
  branchId: z.string(),
  supplierId: z.string(),
  supplierName: z.string(),
  goodsAmount: z.coerce.number(),
  lines: z.array(z.object({
    goodsReceiptItemId: z.string(),
    productId: z.string(),
    productCode: z.string().nullish(),
    productName: z.string(),
    unitName: z.string(),
    batchId: z.string().nullish(),
    batchNumber: z.string(),
    expiryDate: z.string(),
    unitCost: z.coerce.number(),
    received: z.coerce.number(),
    returned: z.coerce.number(),
    lotStock: z.coerce.number(),
    maxReturnable: z.coerce.number(),
  })),
  expenses: z.array(z.object({
    code: z.string(), name: z.string(), receivedAmount: z.coerce.number(), remaining: z.coerce.number(),
  })),
})

/**
 * Trả theo phiếu nhập: `GET /stock-adjustment/returnable/:receiptId`. Lô đã hết (không còn ở chi nhánh) bị bỏ — FE
 * khoá dòng theo id lô. Chi phí hoàn lại: chỉ loại mà danh mục (mock) bật "Hoàn lại khi trả hàng nhập"; mã không có
 * trong danh mục vẫn giữ (BE chỉ trả chi phí NCC).
 */
export async function bePurchaseReturnReturnable(receiptId: string, refundable: (code: string) => boolean): Promise<ReturnableReceipt> {
  const raw = beReturnableSchema.parse((await api.get(`/stock-adjustment/returnable/${receiptId}`)).data)
  return {
    receiptId: raw.receiptId, receiptCode: raw.receiptCode, branchId: raw.branchId,
    supplierId: raw.supplierId, supplierName: raw.supplierName, goodsAmount: raw.goodsAmount,
    lines: raw.lines.flatMap((l) => {
      if (!l.batchId) return []
      const noLot = l.batchNumber === DEFAULT_LOT_NUMBER
      const exp = l.expiryDate.slice(0, 10)
      return [{
        goodsReceiptLineId: l.goodsReceiptItemId, drugId: l.productId, lotId: l.batchId,
        drugCode: l.productCode ?? '', drugName: l.productName, unitName: l.unitName,
        lotNumber: l.batchNumber, expDate: noLot || exp === BE_NO_EXPIRY ? NO_EXPIRY : exp,
        unitCost: l.unitCost, received: l.received, returned: l.returned, lotStock: l.lotStock, maxReturnable: l.maxReturnable,
      }]
    }),
    expenses: raw.expenses.filter((e) => refundable(e.code)).map((e) => ({
      expenseTypeId: beExpenseId(e.code), code: e.code, name: e.name, receivedAmount: e.receivedAmount, remaining: e.remaining,
    })),
  }
}

/** Toàn bộ phiếu khớp lọc — Xuất file. */
export async function bePurchaseReturnFetchAll(p: PurchaseReturnsParams): Promise<PurchaseReturnSummary[]> {
  return (await beFetchAllAdjustmentRows(TYPE, filterOf(p))).map(toPurchaseReturnListItem)
}

export async function bePurchaseReturnDetail(id: string): Promise<PurchaseReturnDetail> {
  const [raw, ctx] = await Promise.all([beAdjustmentDetail(id), beAdjustmentCtx()])
  return toFePurchaseReturnDetail(raw, ctx)
}

/** Tạo phiếu nháp (POST). `drugOf` để ghi chú theo thuốc → `reason` dòng lô. */
export async function bePurchaseReturnCreate(input: CreatePurchaseReturnInput, drugOf?: BeLotDrugResolver): Promise<PurchaseReturnDetail> {
  const raw = await beCreateAdjustment(toBePurchaseReturnCreate(input, drugOf))
  return toFePurchaseReturnDetail(raw, await beAdjustmentCtx())
}

/** Sửa phiếu nháp (PUT thay toàn bộ). `branchId` chỉ để qua lớp kiểm payload — BE không nhận khi sửa. */
export async function bePurchaseReturnUpdate(
  id: string, input: Omit<CreatePurchaseReturnInput, 'branchId'>, drugOf?: BeLotDrugResolver
): Promise<PurchaseReturnDetail> {
  const raw = await beUpdateAdjustment(id, toBePurchaseReturnCreate({ ...input, branchId: '' }, drugOf))
  return toFePurchaseReturnDetail(raw, await beAdjustmentCtx())
}

/** Xác nhận → ghi sổ kho BE → replay vào store mock (POS thấy ngay). Lỗi replay chỉ cảnh báo. */
export async function bePurchaseReturnConfirm(id: string): Promise<PurchaseReturnDetail> {
  const raw = await beConfirmAdjustment(id)
  try {
    const mod = await import('@/mocks/bridge/stock-bridge-adjustment-replay')
    mod.applyBeAdjustmentToStore(raw, useAuthStore.getState().auth.user?.id ?? 'be-unknown')
  } catch (error) {
    console.warn('[stock-bridge] không đồng bộ được phiếu trả hàng nhập vào store mock', error)
  }
  return toFePurchaseReturnDetail(raw, await beAdjustmentCtx())
}

/** Huỷ nháp, hoặc huỷ phiếu đã trả (BE hoàn tồn về lô) → đảo store mock. */
export async function bePurchaseReturnCancel(id: string, reason: string): Promise<PurchaseReturnDetail> {
  const before = await beAdjustmentDetail(id)
  const raw = await beCancelAdjustment(id, reason)
  if (before.status === 'CONFIRMED') {
    try {
      const mod = await import('@/mocks/bridge/stock-bridge-adjustment-replay')
      mod.applyBeAdjustmentCancelToStore(raw, useAuthStore.getState().auth.user?.id ?? 'be-unknown')
    } catch (error) {
      console.warn('[stock-bridge] không đảo được tồn mock sau khi huỷ phiếu trả', error)
    }
  }
  return toFePurchaseReturnDetail(raw, await beAdjustmentCtx())
}
