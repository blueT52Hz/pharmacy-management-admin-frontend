import { z } from 'zod'
import { beDqgLockSchema, toFeDqgLock } from '@/api/contract/dqg'
import { DEFAULT_LOT_NUMBER, NO_EXPIRY } from '@/lib/default-lot'

/**
 * Phiếu điều chỉnh kho BE (`/stock-adjustment`, 4 `type`) — schema đọc + helper dùng chung cho 4 mapper
 * (`be-adjustment-to-fe.ts`). Hình dạng suy từ `select` của repository BE (DB chưa có phiếu mẫu). Số
 * `z.coerce.number()` (BE có thể trả chuỗi); trường BE cho null → `nullish()`.
 */
const num = z.coerce.number()
const idName = z.object({ id: z.string(), code: z.string().nullish(), name: z.string() })
const userBrief = z.object({ id: z.string(), fullName: z.string() }).nullish()

export const beAdjustmentTypeSchema = z.enum(['STOCK_TAKE', 'DISPOSE', 'RETURN_TO_SUPPLIER', 'OTHER'])
export type BeAdjustmentType = z.infer<typeof beAdjustmentTypeSchema>
const beStatus = z.enum(['DRAFT', 'CONFIRMED', 'CANCELLED'])
export type BeAdjustmentStatus = z.infer<typeof beStatus>

export const beAdjustmentSummarySchema = z.object({
  id: z.string(),
  code: z.string(),
  type: beAdjustmentTypeSchema,
  status: beStatus,
  reason: z.string().nullish(),
  confirmedAt: z.string().nullish(),
  cancelledAt: z.string().nullish(),
  createdAt: z.string(),
  updatedAt: z.string().nullish(),
  branch: idName,
  supplier: idName.nullish(),
  _count: z.object({ items: z.number() }).optional(),
  // BE vòng 2: ngày chứng từ, người xuất/trả, người nhận, loại xuất, sao (phiếu cũ: ngày = lúc lập).
  documentDate: z.string().nullish(),
  isFavourite: z.boolean().default(false),
  handler: z.object({ id: z.string(), fullName: z.string() }).nullish(),
  receiver: z.object({ id: z.string(), fullName: z.string() }).nullish(),
  internalUseType: z.object({ id: z.string(), name: z.string() }).nullish(),
  // Tiền phiếu trả NCC (loại khác = 0). BigInt → số; Decimal % → chuỗi.
  goodsReceipt: z.object({ id: z.string(), code: z.string() }).nullish(),
  goodsAmount: num.default(0),
  discountAmount: num.default(0),
  discountPercent: num.nullish(),
  refundExpenseAmount: num.default(0),
  totalAmount: num.default(0),
  supplierPaid: num.default(0),
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'COD']).nullish(),
  ...beDqgLockSchema,
})
export type BeAdjustmentSummary = z.infer<typeof beAdjustmentSummarySchema>

const beAdjustmentItemSchema = z.object({
  id: z.string(),
  systemQuantity: num.nullish(),
  actualQuantity: num.nullish(),
  /** Delta có dấu lưu ở BE: kiểm kê = đếm − sổ sách; xuất huỷ/trả NCC âm; nội bộ (OTHER) theo dấu đã gửi. */
  quantity: num,
  /** 0 khi nháp; chốt = giá nhập lô lúc xác nhận. */
  unitCost: num.nullish(),
  reason: z.string().nullish(),
  /** Trả NCC: giá trả / đơn vị cơ bản + dòng phiếu nhập gốc. */
  returnPrice: num.nullish(),
  goodsReceiptItemId: z.string().nullish(),
  product: idName,
  batch: z.object({
    id: z.string(),
    batchNumber: z.string(),
    expiryDate: z.string(),
    status: z.string().nullish(),
  }),
})
export type BeAdjustmentItem = z.infer<typeof beAdjustmentItemSchema>

export const beAdjustmentDetailSchema = beAdjustmentSummarySchema.extend({
  branchId: z.string(),
  note: z.string().nullish(),
  cancelReason: z.string().nullish(),
  createdByUser: userBrief,
  confirmedByUser: userBrief,
  cancelledByUser: userBrief,
  refundExpenses: z.array(z.object({
    code: z.string(), name: z.string(), receivedAmount: num, amount: num,
  })).nullish(),
  items: z.array(beAdjustmentItemSchema),
})
export type BeAdjustmentDetail = z.infer<typeof beAdjustmentDetailSchema>

const FE_STATUS = { DRAFT: 'draft', CONFIRMED: 'completed', CANCELLED: 'cancelled' } as const
const BE_STATUS = { draft: 'DRAFT', completed: 'CONFIRMED', cancelled: 'CANCELLED' } as const
export type FeDocStatus = (typeof FE_STATUS)[BeAdjustmentStatus]

export const toFeDocStatus = (s: BeAdjustmentStatus): FeDocStatus => FE_STATUS[s]
export const toBeDocStatus = (s: FeDocStatus): BeAdjustmentStatus => BE_STATUS[s]

/** Lý do mặc định điền sẵn ô "Lý do" của form theo loại (BE bắt buộc, FE gợi ý). */
export const DEFAULT_ADJUSTMENT_REASON: Record<BeAdjustmentType, string> = {
  STOCK_TAKE: 'Kiểm kê kho',
  DISPOSE: 'Xuất huỷ hàng',
  RETURN_TO_SUPPLIER: 'Trả hàng nhà cung cấp',
  OTHER: 'Xuất dùng nội bộ',
}

/** Tra cứu từ store mock (đã nạp danh mục + giá vốn từ BE ở đợt 3–5). Store nạp động để adapter không kéo mock lúc tải. */
export interface BeAdjustmentCtx {
  unitNameOf: (drugId: string) => string
  costOf: (branchId: string, drugId: string) => number
}

export async function beAdjustmentCtx(): Promise<BeAdjustmentCtx> {
  // F6: cầu nối chạy nền — chờ nạp xong mới đọc store (lỗi → reject, không đọc dữ liệu seed).
  await (await import('@/mocks/bridge/catalog-bridge')).waitCatalogBridge()
  const { store } = await import('@/mocks/store')
  return {
    unitNameOf: (drugId) => {
      const unitId = store.drugs.find((d) => d.id === drugId)?.baseUnitId
      return store.units.find((u) => u.id === unitId)?.name ?? ''
    },
    costOf: (branchId, drugId) => store.drugCosts.find((c) => c.branchId === branchId && c.drugId === drugId)?.avgCost ?? 0,
  }
}

const dateOnly = (v: string) => v.slice(0, 10)

/** Phần dòng dùng chung 4 loại phiếu (chưa gồm trường riêng từng loại). */
export interface BeLineBase {
  id: string
  drugId: string
  drugCode: string
  drugName: string
  unitName: string
  /** Id lô BE — chỉ dùng trong màn BE. */
  lotId: string
  lotNumber: string
  expDate: string
  reason?: string
  /** Giá vốn / đơn vị gốc: CONFIRMED = chốt BE; DRAFT (BE trả 0) = giá vốn bình quân store (tạm tính). */
  unitCost: number
  /** Số lượng tuyệt đối của dòng (xuất/trả/huỷ/nội bộ). */
  qty: number
}

export function beLineBase(item: BeAdjustmentItem, raw: BeAdjustmentDetail, ctx: BeAdjustmentCtx): BeLineBase {
  const noLot = item.batch.batchNumber === DEFAULT_LOT_NUMBER
  const frozen = raw.status === 'CONFIRMED' ? (item.unitCost ?? 0) : 0
  return {
    id: item.id,
    drugId: item.product.id,
    drugCode: item.product.code ?? '',
    drugName: item.product.name,
    unitName: ctx.unitNameOf(item.product.id),
    lotId: item.batch.id,
    lotNumber: item.batch.batchNumber,
    expDate: noLot ? NO_EXPIRY : dateOnly(item.batch.expiryDate),
    reason: item.reason ?? undefined,
    unitCost: frozen > 0 ? frozen : ctx.costOf(raw.branchId, item.product.id),
    qty: Math.abs(item.quantity),
  }
}

/** Đầu phiếu dùng chung (chưa gồm trường theo loại như `countDate`/`disposedAt`/…, tổng, người xuất/trả). */
export function beHeaderBase(raw: BeAdjustmentDetail) {
  return {
    id: raw.id,
    code: raw.code,
    branchId: raw.branchId,
    branchName: raw.branch.name,
    status: toFeDocStatus(raw.status),
    ...toFeDqgLock(raw),
    note: raw.note ?? undefined,
    reason: raw.reason ?? undefined,
    cancelReason: raw.cancelReason ?? undefined,
    createdBy: raw.createdByUser?.id ?? 'be-unknown',
    createdByName: raw.createdByUser?.fullName ?? '',
    createdAt: raw.createdAt,
    completedBy: raw.confirmedByUser?.id,
    completedByName: raw.confirmedByUser?.fullName,
    completedAt: raw.confirmedAt ?? undefined,
    cancelledBy: raw.cancelledByUser?.id,
    cancelledByName: raw.cancelledByUser?.fullName,
    cancelledAt: raw.cancelledAt ?? undefined,
  }
}

/** Số thuốc khác nhau trong phiếu (BE `_count.items` đếm lô). */
export const countDrugs = (lines: { drugId: string }[]) => new Set(lines.map((l) => l.drugId)).size

/** Ghi chú theo thuốc (`itemNotes`) đọc lại từ `reason` dòng đầu của từng thuốc (R8). */
export function itemNotesOf(lines: { drugId: string; reason?: string }[]): Record<string, string> | undefined {
  const out: Record<string, string> = {}
  for (const l of lines) if (l.reason && !(l.drugId in out)) out[l.drugId] = l.reason
  return Object.keys(out).length ? out : undefined
}
