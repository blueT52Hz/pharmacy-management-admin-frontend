import { z } from 'zod'
import { idSchema } from './common'

export const goodsReceiptStatusSchema = z.enum(['draft', 'confirmed', 'cancelled'])
export type GoodsReceiptStatus = z.infer<typeof goodsReceiptStatusSchema>

export const GOODS_RECEIPT_STATUS_LABELS: Record<GoodsReceiptStatus, string> = {
  draft: 'Nháp',
  confirmed: 'Đã xác nhận',
  cancelled: 'Đã huỷ',
}

export const goodsReceiptLineSchema = z.object({
  id: idSchema,
  receiptId: idSchema,
  drugId: idSchema,
  unitId: idSchema,
  qty: z.number().positive('Số lượng phải lớn hơn 0'),
  qtyInBase: z.number().int().positive(),
  unitCost: z.number().nonnegative('Giá nhập không được âm'),
  lineAmount: z.number().nonnegative(),
  // Rỗng hợp lệ ở contract: hàng không theo lô không có số lô. Bắt buộc khi
  // trackLots do domain kiểm (LOT_REQUIRED) — contract không biết loại hàng.
  lotNumber: z.string(),
  mfgDate: z.string(),
  expDate: z.string(),
})
export type GoodsReceiptLine = z.infer<typeof goodsReceiptLineSchema>

export const goodsReceiptSchema = z.object({
  id: idSchema,
  code: z.string().min(1),
  branchId: idSchema,
  supplierId: idSchema,
  invoiceNo: z.string().optional(),
  receiptDate: z.string().min(1, 'Thiếu ngày nhập'),
  status: goodsReceiptStatusSchema,
  totalAmount: z.number().nonnegative(),
  note: z.string().optional(),
  createdBy: idSchema,
  /** "Tiền trả NCC" dự định; khi xác nhận mới thành phiếu thanh toán TTPN. */
  payNow: z.number().nonnegative().default(0),
  /** Server ghi lúc xác nhận — mốc của dòng "Nhập hàng" trong sổ nợ NCC. */
  confirmedAt: z.string().optional(),
  /** Tính khi trả về (không lưu): đã trả NCC / còn nợ (chỉ phiếu đã xác nhận mới có nợ). */
  paidAmount: z.number().default(0),
  debtAmount: z.number().default(0),
})
export type GoodsReceipt = z.infer<typeof goodsReceiptSchema>

export const goodsReceiptWithLinesSchema = goodsReceiptSchema.extend({
  lines: z.array(goodsReceiptLineSchema),
})
export type GoodsReceiptWithLines = z.infer<typeof goodsReceiptWithLinesSchema>

/** Dòng lúc nhập liệu: chưa có id, chưa có qtyInBase và lineAmount (server tính). */
export const goodsReceiptLineInputSchema = goodsReceiptLineSchema.omit({
  id: true,
  receiptId: true,
  qtyInBase: true,
  lineAmount: true,
})
export type GoodsReceiptLineInput = z.infer<typeof goodsReceiptLineInputSchema>

export const createGoodsReceiptSchema = z.object({
  branchId: idSchema,
  supplierId: idSchema,
  invoiceNo: z.string().optional(),
  receiptDate: z.string().min(1, 'Thiếu ngày nhập'),
  note: z.string().optional(),
  payNow: z.number().nonnegative('Tiền trả NCC không được âm').default(0),
  lines: z.array(goodsReceiptLineInputSchema).min(1, 'Phiếu nhập phải có ít nhất một dòng'),
})
export type CreateGoodsReceiptInput = z.infer<typeof createGoodsReceiptSchema>
