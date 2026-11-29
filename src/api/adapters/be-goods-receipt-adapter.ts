import { z } from 'zod'
import { beDqgLockSchema, toFeDqgLock } from '@/api/contract/dqg'
import type { GoodsReceiptStatus, GoodsReceiptSummary, GoodsReceiptWithLines } from '@/api/contract'
import {
  beReceiptExpensesSchema, beReceiptItemSchema, toFeExpenses, toFeItemNotes, toFeReceiptLines,
} from './be-goods-receipt-line-adapter'

export { isBeNoLotItem, type BeReceiptItem } from './be-goods-receipt-line-adapter'

/**
 * Phiếu nhập BE (`/goods-receipt`) → view model FE (đọc). Tiền parse `z.coerce.number()` (BigInt vượt 2^53
 * BE trả chuỗi). Đợt 4 bổ sung: người nhập (`receiverUser`), hình thức trả, chiết khấu %, chi phí nhập,
 * giảm giá/ghi chú dòng, người tạo + tổng SL ở danh sách.
 */
const money = z.coerce.number()
const idName = z.object({ id: z.string(), code: z.string().nullish(), name: z.string() })
const userBrief = z.object({ id: z.string(), fullName: z.string() }).nullish()
const beStatus = z.enum(['DRAFT', 'CONFIRMED', 'CANCELLED'])

export const beReceiptSummarySchema = z.object({
  id: z.string(),
  code: z.string(),
  status: beStatus,
  receivedAt: z.string().nullish(),
  subtotalAmount: money,
  discountAmount: money,
  /** % chiết khấu phiếu; null = giảm theo VND. */
  discountPercent: money.nullish(),
  vatAmount: money,
  supplierExpenseAmount: money.nullish(),
  otherExpenseAmount: money.nullish(),
  totalAmount: money,
  paidAmount: money,
  paymentStatus: z.enum(['UNPAID', 'PARTIAL', 'PAID']),
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER']).nullish(),
  supplierInvoiceNo: z.string().nullish(),
  supplierInvoiceDate: z.string().nullish(),
  confirmedAt: z.string().nullish(),
  cancelledAt: z.string().nullish(),
  createdAt: z.string(),
  // BE trả null khi phiếu chưa sửa lần nào (phiếu mới tạo).
  updatedAt: z.string().nullish(),
  receiverId: z.string().nullish(),
  branch: idName,
  supplier: idName,
  createdByUser: userBrief,
  receiverUser: userBrief,
  /** Chỉ có ở danh sách: Σ số lượng dòng (đơn vị nhập). */
  totalQuantity: money.nullish(),
  _count: z.object({ items: z.number() }).optional(),
  ...beDqgLockSchema,
})
export type BeReceiptSummary = z.infer<typeof beReceiptSummarySchema>

export const beReceiptDetailSchema = beReceiptSummarySchema.extend({
  branchId: z.string(),
  supplierId: z.string(),
  note: z.string().nullish(),
  cancelReason: z.string().nullish(),
  expenses: beReceiptExpensesSchema,
  /** Nợ của phiếu đã bù bằng phiếu trả NCC (chỉ chi tiết); BE cũ không có / người không thấy giá vốn → null. */
  returnedAmount: money.nullish(),
  confirmedByUser: userBrief,
  cancelledByUser: userBrief,
  items: z.array(beReceiptItemSchema),
  /** Chỉ có ở phản hồi tạo/sửa/xác nhận/huỷ. */
  warnings: z.array(z.string()).optional(),
})
export type BeReceiptDetail = z.infer<typeof beReceiptDetailSchema>

/** Dòng tổng toàn bộ phiếu khớp lọc (bỏ phiếu huỷ) — `summary` của `GET /goods-receipt`. */
export const beReceiptListSummarySchema = z.object({
  totalAmount: money,
  subtotalAmount: money,
  discountAmount: money,
  paidAmount: money,
  totalQuantity: money,
})

const FE_STATUS: Record<z.infer<typeof beStatus>, GoodsReceiptStatus> = {
  DRAFT: 'draft', CONFIRMED: 'confirmed', CANCELLED: 'cancelled',
}

/** Đầu phiếu: phần dùng chung danh sách + chi tiết. */
function toFeReceiptHead(raw: BeReceiptSummary): GoodsReceiptSummary {
  const confirmed = raw.status === 'CONFIRMED'
  const pct = raw.discountPercent != null
  return {
    id: raw.id,
    code: raw.code,
    branchId: raw.branch.id,
    supplierId: raw.supplier.id,
    invoiceNo: raw.supplierInvoiceNo ?? undefined,
    // Ngày nhập = ngày nhận thực tế; phiếu nháp chưa nhập ngày thì dùng ngày lập (R8).
    receiptDate: raw.receivedAt ?? raw.createdAt,
    status: FE_STATUS[raw.status],
    ...toFeDqgLock(raw),
    totalAmount: raw.totalAmount,
    createdBy: raw.createdByUser?.id ?? 'be-unknown',
    // "Tiền trả NCC" FE ↔ paidAmount BE (R6).
    payNow: raw.paidAmount,
    payMethod: raw.paymentMethod === 'BANK_TRANSFER' ? 'transfer' : 'cash',
    confirmedAt: raw.confirmedAt ?? undefined,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt ?? undefined,
    paidAmount: raw.paidAmount,
    debtAmount: confirmed ? Math.max(raw.totalAmount - raw.paidAmount, 0) : 0,
    receiverId: raw.receiverUser?.id ?? raw.receiverId ?? undefined,
    discountType: pct ? 'pct' : 'vnd',
    discountValue: pct ? raw.discountPercent! : raw.discountAmount,
    discount: raw.discountAmount,
    expenses: [],
    goodsAmount: raw.subtotalAmount,
    supplierExpense: raw.supplierExpenseAmount ?? 0,
    otherExpense: raw.otherExpenseAmount ?? 0,
    vatAmount: raw.vatAmount,
    supplierInvoiceDate: raw.supplierInvoiceDate ?? undefined,
    receivedAt: raw.receivedAt ?? undefined,
    cancelledAt: raw.cancelledAt ?? undefined,
    paymentStatus: raw.paymentStatus,
    supplierCode: raw.supplier.code ?? '',
    supplierName: raw.supplier.name,
    branchName: raw.branch.name,
    createdByName: raw.createdByUser?.fullName ?? '',
    receiverName: raw.receiverUser?.fullName ?? '',
    totalQty: raw.totalQuantity ?? 0,
    itemCount: raw._count?.items ?? 0,
  }
}

export const toFeReceiptSummary = (raw: BeReceiptSummary): GoodsReceiptSummary => toFeReceiptHead(raw)

/** Chi tiết kèm dòng. `extra.warnings` = cảnh báo từ phản hồi tạo/sửa/xác nhận. */
export function toFeReceiptWithLines(raw: BeReceiptDetail, extra?: { warnings?: string[] }): GoodsReceiptWithLines {
  const head = toFeReceiptHead(raw)
  const lines = toFeReceiptLines(raw.id, raw.items)
  return {
    ...head,
    expenses: toFeExpenses(raw.expenses),
    returnedAmount: raw.returnedAmount ?? 0,
    itemNotes: toFeItemNotes(raw.items),
    note: raw.note ?? undefined,
    cancelReason: raw.cancelReason ?? undefined,
    cancelledByName: raw.cancelledByUser?.fullName,
    confirmedByName: raw.confirmedByUser?.fullName,
    totalQty: raw.totalQuantity ?? lines.reduce((s, l) => s + l.qty, 0),
    warnings: extra?.warnings ?? raw.warnings,
    lines,
  }
}
