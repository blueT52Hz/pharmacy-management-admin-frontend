import { z } from 'zod'
import { beDqgLockSchema, toFeDqgLock } from '@/api/contract/dqg'
import type { PaymentMethod, SalesOrderDetail, SalesOrderStatus } from '@/api/contract'

/**
 * Đơn bán BE (`/order`) → view model FE (đọc). Tiền parse `z.coerce.number()`; trường có thể null dùng
 * `nullish()`. Bỏ qua `paymentStatus`/`shippingFee`/`confirmedAt`/`prescriptionImageUrl` (zod không strict,
 * `status` đủ). Khách BE ≠ khách mock → `customerId` để trống. Giảm giá, ghi đè tương tác, thẻ: BE vòng 2. Bảng giá
 * BE chưa có. Huỷ hoá đơn đã thu = CANCELLED + paymentStatus REFUNDED → FE 'voided'.
 */
const money = z.coerce.number()
const beStatus = z.enum(['PENDING', 'COMPLETED', 'CANCELLED'])
export type BeOrderStatus = z.infer<typeof beStatus>

const STATUS_TO_FE: Record<BeOrderStatus, SalesOrderStatus> = {
  PENDING: 'draft',
  COMPLETED: 'completed',
  CANCELLED: 'voided',
}
export const toFeOrderStatus = (s: BeOrderStatus): SalesOrderStatus => STATUS_TO_FE[s]
export const toBeOrderStatus = (s: SalesOrderStatus): BeOrderStatus =>
  (Object.keys(STATUS_TO_FE) as BeOrderStatus[]).find((k) => STATUS_TO_FE[k] === s)!

export const beOrderSummarySchema = z.object({
  id: z.string(),
  code: z.string(),
  channel: z.string().nullish(),
  status: beStatus,
  totalAmount: money,
  createdAt: z.string(),
  completedAt: z.string().nullish(),
  cancelledAt: z.string().nullish(),
  branch: z.object({ id: z.string(), code: z.string().nullish(), name: z.string() }),
  customer: z.object({ id: z.string(), name: z.string(), phone: z.string().nullish() }).nullish(),
  staff: z.object({ id: z.string(), fullName: z.string() }),
  /** Bảng giá áp lúc bán (null = giá chung); tên chụp lại. */
  priceBookId: z.string().nullish(),
  priceBookName: z.string().nullish(),
  _count: z.object({ items: z.number() }).optional(),
  ...beDqgLockSchema,
})
export type BeOrderSummary = z.infer<typeof beOrderSummarySchema>

const beBatchSchema = z.object({
  id: z.string(),
  /** Số lượng theo đơn vị gốc. */
  quantity: money,
  unitCost: money.nullish(),
  batch: z.object({ id: z.string(), batchNumber: z.string(), expiryDate: z.string() }),
})

const beItemSchema = z.object({
  id: z.string(),
  productId: z.string(),
  productUnitId: z.string(),
  productName: z.string(),
  unitName: z.string(),
  conversionRate: money.nullish(),
  quantity: money,
  baseQuantity: money,
  unitPrice: money,
  totalPrice: money,
  /** Nhãn "Mua cho" của dòng (null = không gắn). */
  forWhom: z.string().nullish(),
  /** Bảng giá đã cho giá dòng này (id/tên chụp lại); null = Giá chung hoặc đơn cũ. */
  priceBookId: z.string().nullish(),
  priceBookName: z.string().nullish(),
  batches: z.array(beBatchSchema).default([]),
})
export type BeOrderItem = z.infer<typeof beItemSchema>

const bePaymentSchema = z.object({
  id: z.string(),
  /** PAYMENT = thu, REFUND = hoàn khi huỷ hoá đơn đã thu. Dòng cũ trước migration mặc định PAYMENT. */
  kind: z.enum(['PAYMENT', 'REFUND']).default('PAYMENT'),
  method: z.enum(['CASH', 'BANK_TRANSFER', 'CARD', 'COD']),
  amount: money,
  status: z.string().nullish(),
  transactionCode: z.string().nullish(),
  paidAt: z.string().nullish(),
  createdByUser: z.object({ id: z.string(), fullName: z.string() }).nullish(),
})

export const beOrderDetailSchema = beOrderSummarySchema.extend({
  branchId: z.string(),
  subtotalAmount: money,
  discountAmount: money.default(0),
  paymentStatus: z.string().nullish(),
  interactionOverride: z.object({
    reason: z.string(),
    warningIds: z.array(z.string()),
    warningSummaries: z.array(z.string()),
    byUserId: z.string(),
    // Dược sĩ duyệt (BE từ đợt tương tác thuốc); đơn cũ không có.
    byUserName: z.string().optional(),
    manual: z.boolean().optional(),
    at: z.string(),
  }).nullish(),
  note: z.string().nullish(),
  cancelReason: z.string().nullish(),
  cancelledByUser: z.object({ id: z.string(), fullName: z.string() }).nullish(),
  prescriptionCode: z.string().nullish(),
  prescriberName: z.string().nullish(),
  prescribedAt: z.string().nullish(),
  prescriptionFacility: z.string().nullish(),
  prescriptionDiagnosis: z.string().nullish(),
  items: z.array(beItemSchema),
  payments: z.array(bePaymentSchema).default([]),
})
export type BeOrderDetail = z.infer<typeof beOrderDetailSchema>

/** Lô BE trả `expiryDate` dạng `YYYY-MM-DD` (hoặc ISO) → lấy phần ngày. */
const dateOnly = (v: string) => v.slice(0, 10)

/**
 * `unitIdOf`: productUnitId BE → unitId FE (store.drugUnitConversions); thiếu → dùng chính productUnitId
 * (UI ưu tiên `unitName` chụp từ BE nên vẫn hiển thị đúng).
 */
export function toFeSalesOrderDetail(
  raw: BeOrderDetail,
  unitIdOf?: (productUnitId: string) => string | undefined
): SalesOrderDetail {
  // Hình thức thu = lượt THU đầu tiên (lượt hoàn khi huỷ không phải cách khách trả).
  const pay = raw.payments.find((p) => p.kind === 'PAYMENT')
  const feMethod = (m: string | undefined): PaymentMethod => (m === 'BANK_TRANSFER' ? 'transfer' : m === 'CARD' ? 'card' : 'cash')
  const paymentMethod = feMethod(pay?.method)
  return {
    id: raw.id,
    code: raw.code,
    branchId: raw.branchId,
    customerId: undefined,
    soldAt: raw.completedAt ?? raw.createdAt,
    status: toFeOrderStatus(raw.status),
    ...toFeDqgLock(raw),
    subtotal: raw.subtotalAmount,
    discount: raw.discountAmount,
    total: raw.totalAmount,
    interactionOverride: raw.interactionOverride ?? undefined,
    // Đơn chưa thu: 'cash' giữ chỗ — UI chế độ BE hiện "Chưa thu" theo status draft (R11).
    paymentMethod,
    note: raw.note ?? undefined,
    createdBy: raw.staff.id,
    customerName: raw.customer?.name,
    customerPhone: raw.customer?.phone ?? undefined,
    staffName: raw.staff.fullName,
    priceBookId: raw.priceBookId ?? undefined,
    priceBookName: raw.priceBookName ?? undefined,
    cancelReason: raw.cancelReason ?? undefined,
    cancelledAt: raw.cancelledAt ?? undefined,
    cancelledById: raw.cancelledByUser?.id,
    cancelledByName: raw.cancelledByUser?.fullName,
    prescriptionCode: raw.prescriptionCode ?? undefined,
    prescriberName: raw.prescriberName ?? undefined,
    prescribedAt: raw.prescribedAt ? dateOnly(raw.prescribedAt) : undefined,
    prescriptionFacility: raw.prescriptionFacility ?? undefined,
    prescriptionDiagnosis: raw.prescriptionDiagnosis ?? undefined,
    transactionCode: pay?.transactionCode ?? undefined,
    paymentHistory: raw.payments.map((p) => ({
      id: p.id,
      kind: p.kind === 'REFUND' ? ('refund' as const) : ('payment' as const),
      method: feMethod(p.method),
      amount: p.amount,
      at: p.paidAt ?? undefined,
      transactionCode: p.transactionCode ?? undefined,
      byId: p.createdByUser?.id,
      byName: p.createdByUser?.fullName,
    })),
    lineCount: raw._count?.items ?? raw.items.length,
    lines: raw.items.map((it) => ({
      id: it.id,
      orderId: raw.id,
      drugId: it.productId,
      unitId: unitIdOf?.(it.productUnitId) ?? it.productUnitId,
      qty: it.quantity,
      qtyInBase: it.baseQuantity,
      unitPrice: it.unitPrice,
      lineAmount: it.totalPrice,
      drugName: it.productName,
      unitName: it.unitName,
      forWhom: it.forWhom ?? undefined,
      priceBookId: it.priceBookId ?? null,
      priceBookName: it.priceBookName ?? null,
      allocations: it.batches.map((b) => ({
        id: b.id,
        lineId: it.id,
        lotId: b.batch.id,
        qtyInBase: b.quantity,
        lotNumber: b.batch.batchNumber,
        expDate: dateOnly(b.batch.expiryDate),
      })),
    })),
  }
}
