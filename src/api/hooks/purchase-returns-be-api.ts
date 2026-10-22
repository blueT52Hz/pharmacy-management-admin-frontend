import type { PurchaseReturnDetail, PurchaseReturnPage, PurchaseReturnSummary, CreatePurchaseReturnInput } from '@/api/contract'
import { beAdjustmentCtx, toBeDocStatus } from '@/api/adapters/be-adjustment-adapter'
import { toFePurchaseReturnDetail } from '@/api/adapters/be-adjustment-to-fe'
import { toBePurchaseReturnCreate, type BeLotDrugResolver } from '@/api/adapters/be-adjustment-payload'
import { useAuthStore } from '@/stores/auth-store'
import {
  beAdjustmentDetail, beCancelAdjustment, beConfirmAdjustment, beCreateAdjustment, beFetchAllAdjustments, beListAdjustments,
} from './adjustments-be-api'
import type { PurchaseReturnsParams } from './use-purchase-returns'

/**
 * Nhánh BE của hook trả hàng nhập (đợt 6, R15): `/stock-adjustment` type `RETURN_TO_SUPPLIER`. Trả view FE đã map;
 * tiền = 0 (UI bọc BeMissing). Lọc BE chỉ có: trạng thái (chọn một), ngày lập phiếu, mã phiếu.
 */
const TYPE = 'RETURN_TO_SUPPLIER' as const

const filterOf = (p: PurchaseReturnsParams) => ({
  branchId: p.branchId,
  statuses: p.statuses?.map(toBeDocStatus),
  from: p.from,
  to: p.to,
  code: p.code,
})

/** Một trang phiếu. Dòng tổng = tổng của TRANG này (không tính phiếu huỷ); tiền BE chưa có nên 0. */
export async function bePurchaseReturnList(p: PurchaseReturnsParams): Promise<PurchaseReturnPage> {
  const [res, ctx] = await Promise.all([
    beListAdjustments(TYPE, { ...filterOf(p), page: p.page ?? 1, pageSize: p.pageSize ?? 15 }),
    beAdjustmentCtx(),
  ])
  const items = res.items.map((r) => toFePurchaseReturnDetail(r, ctx))
  const totalQty = items.filter((i) => i.status !== 'cancelled').reduce((s, i) => s + i.totalQty, 0)
  return {
    items, total: res.total, page: res.page, pageSize: res.pageSize,
    summary: { goodsAmount: 0, discount: 0, refundExpense: 0, totalAmount: 0, supplierPaid: 0, totalQty },
  }
}

/** Toàn bộ phiếu khớp lọc — Xuất file. */
export async function bePurchaseReturnFetchAll(p: PurchaseReturnsParams): Promise<PurchaseReturnSummary[]> {
  const [raws, ctx] = await Promise.all([beFetchAllAdjustments(TYPE, filterOf(p)), beAdjustmentCtx()])
  return raws.map((r) => toFePurchaseReturnDetail(r, ctx))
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

/** Chỉ huỷ được phiếu nháp (đã xác nhận → BE 1701). Không đụng tồn nên không replay. */
export async function bePurchaseReturnCancel(id: string, reason: string): Promise<PurchaseReturnDetail> {
  const raw = await beCancelAdjustment(id, reason)
  return toFePurchaseReturnDetail(raw, await beAdjustmentCtx())
}
