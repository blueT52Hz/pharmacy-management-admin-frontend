import { z } from 'zod'
import type { GoodsReceiptStatus, GoodsReceiptSummary, GoodsReceiptWithLines } from '@/api/contract'
import { DEFAULT_LOT_NUMBER } from '@/lib/default-lot'

/**
 * Phiếu nhập BE (`/goods-receipt`) → view model FE (đọc). Tiền parse `z.coerce.number()` (BigInt vượt 2^53
 * BE trả chuỗi). Trường FE mà BE chưa có (người nhập, hình thức trả, chi phí, ghi chú hàng) giữ mặc định —
 * UI khoá/BeMissing. Danh sách không có người tạo/tổng SL (R20); chi tiết có người tạo/xác nhận/huỷ.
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
  vatAmount: money,
  totalAmount: money,
  paidAmount: money,
  paymentStatus: z.enum(['UNPAID', 'PARTIAL', 'PAID']),
  supplierInvoiceNo: z.string().nullish(),
  supplierInvoiceDate: z.string().nullish(),
  confirmedAt: z.string().nullish(),
  cancelledAt: z.string().nullish(),
  createdAt: z.string(),
  // BE trả null khi phiếu chưa sửa lần nào (phiếu mới tạo).
  updatedAt: z.string().nullish(),
  branch: idName,
  supplier: idName,
  _count: z.object({ items: z.number() }).optional(),
})
export type BeReceiptSummary = z.infer<typeof beReceiptSummarySchema>

const beReceiptItemSchema = z.object({
  id: z.string(),
  productId: z.string(),
  productUnitId: z.string(),
  quantity: money,
  conversionRate: money,
  baseQuantity: money,
  importPrice: money,
  totalPrice: money,
  batchNumber: z.string(),
  manufacturingDate: z.string().nullish(),
  expiryDate: z.string(),
  product: idName,
  productUnit: z.object({ id: z.string(), unit: idName }),
})
export type BeReceiptItem = z.infer<typeof beReceiptItemSchema>

export const beReceiptDetailSchema = beReceiptSummarySchema.extend({
  branchId: z.string(),
  supplierId: z.string(),
  note: z.string().nullish(),
  cancelReason: z.string().nullish(),
  createdByUser: userBrief,
  confirmedByUser: userBrief,
  cancelledByUser: userBrief,
  items: z.array(beReceiptItemSchema),
  /** Chỉ có ở phản hồi tạo/sửa/xác nhận/huỷ. */
  warnings: z.array(z.string()).optional(),
})
export type BeReceiptDetail = z.infer<typeof beReceiptDetailSchema>

const FE_STATUS: Record<z.infer<typeof beStatus>, GoodsReceiptStatus> = {
  DRAFT: 'draft', CONFIRMED: 'confirmed', CANCELLED: 'cancelled',
}

/** Dòng hàng không theo lô gửi lên là `KHONG-LO` → đọc về lot/mfg/exp rỗng như FE vẫn làm. */
export const isBeNoLotItem = (item: Pick<BeReceiptItem, 'batchNumber'>) => item.batchNumber === DEFAULT_LOT_NUMBER

/** Đầu phiếu: phần dùng chung danh sách + chi tiết. */
function toFeReceiptHead(raw: BeReceiptSummary): GoodsReceiptSummary {
  const confirmed = raw.status === 'CONFIRMED'
  return {
    id: raw.id,
    code: raw.code,
    branchId: raw.branch.id,
    supplierId: raw.supplier.id,
    invoiceNo: raw.supplierInvoiceNo ?? undefined,
    // Ngày nhập = ngày nhận thực tế; phiếu nháp chưa nhập ngày thì dùng ngày lập (R8).
    receiptDate: raw.receivedAt ?? raw.createdAt,
    status: FE_STATUS[raw.status],
    totalAmount: raw.totalAmount,
    createdBy: 'be-unknown',
    // "Tiền trả NCC" FE ↔ paidAmount BE (R6); hình thức trả BE không có.
    payNow: raw.paidAmount,
    payMethod: 'cash',
    confirmedAt: raw.confirmedAt ?? undefined,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt ?? undefined,
    paidAmount: raw.paidAmount,
    debtAmount: confirmed ? Math.max(raw.totalAmount - raw.paidAmount, 0) : 0,
    discountType: 'vnd',
    discountValue: raw.discountAmount,
    discount: raw.discountAmount,
    expenses: [],
    goodsAmount: raw.subtotalAmount,
    supplierExpense: 0,
    otherExpense: 0,
    vatAmount: raw.vatAmount,
    supplierInvoiceDate: raw.supplierInvoiceDate ?? undefined,
    receivedAt: raw.receivedAt ?? undefined,
    cancelledAt: raw.cancelledAt ?? undefined,
    paymentStatus: raw.paymentStatus,
    supplierCode: raw.supplier.code ?? '',
    supplierName: raw.supplier.name,
    branchName: raw.branch.name,
    createdByName: '',
    receiverName: '',
    totalQty: 0,
    itemCount: raw._count?.items ?? 0,
  }
}

/** Dòng danh sách. Người tạo / người nhập / tổng SL: BE list không có (R20) → UI bọc BeMissing. */
export const toFeReceiptSummary = (raw: BeReceiptSummary): GoodsReceiptSummary => toFeReceiptHead(raw)

/** Chi tiết kèm dòng. `extra.warnings` = cảnh báo từ phản hồi tạo/sửa/xác nhận. */
export function toFeReceiptWithLines(raw: BeReceiptDetail, extra?: { warnings?: string[] }): GoodsReceiptWithLines {
  const head = toFeReceiptHead(raw)
  const lines = raw.items.map((it) => {
    const noLot = isBeNoLotItem(it)
    return {
      id: it.id,
      receiptId: raw.id,
      drugId: it.product.id,
      unitId: it.productUnit.unit.id,
      qty: it.quantity,
      qtyInBase: it.baseQuantity,
      unitCost: it.importPrice,
      discount: 0,
      lineAmount: it.totalPrice,
      lotNumber: noLot ? '' : it.batchNumber,
      mfgDate: noLot ? '' : (it.manufacturingDate ?? ''),
      expDate: noLot ? '' : it.expiryDate,
      drugCode: it.product.code ?? '',
      drugName: it.product.name,
      unitName: it.productUnit.unit.name,
    }
  })
  return {
    ...head,
    createdBy: raw.createdByUser?.id ?? 'be-unknown',
    createdByName: raw.createdByUser?.fullName ?? '',
    note: raw.note ?? undefined,
    cancelReason: raw.cancelReason ?? undefined,
    cancelledByName: raw.cancelledByUser?.fullName,
    confirmedByName: raw.confirmedByUser?.fullName,
    totalQty: lines.reduce((s, l) => s + l.qty, 0),
    warnings: extra?.warnings ?? raw.warnings,
    lines,
  }
}
