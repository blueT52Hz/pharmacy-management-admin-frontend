import { z } from 'zod'
import { idSchema } from './common'
import { amountValueTypeSchema, receiptExpenseInputSchema, receiptExpenseSchema } from './purchase-expense-type'

export const goodsReceiptStatusSchema = z.enum(['draft', 'confirmed', 'cancelled'])
export type GoodsReceiptStatus = z.infer<typeof goodsReceiptStatusSchema>

// Nhãn theo KiotViet (enum giữ nguyên).
export const GOODS_RECEIPT_STATUS_LABELS: Record<GoodsReceiptStatus, string> = {
  draft: 'Phiếu tạm',
  confirmed: 'Đã nhập hàng',
  cancelled: 'Đã hủy',
}

export const goodsReceiptLineSchema = z.object({
  id: idSchema,
  receiptId: idSchema,
  drugId: idSchema,
  unitId: idSchema,
  qty: z.number().positive('Số lượng phải lớn hơn 0'),
  qtyInBase: z.number().int().positive(),
  unitCost: z.number().nonnegative('Giá nhập không được âm'),
  /** Giảm giá trên MỖI đơn vị (VND). lineAmount = qty × (unitCost − discount). */
  discount: z.number().nonnegative('Giảm giá không được âm').default(0),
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
  /** "Cần trả nhà cung cấp" = tổng tiền hàng − giảm giá + chi phí trả NCC (server tính). */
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
  /** Người nhập (KiotViet). Phiếu cũ không có → hiển thị người tạo. */
  receiverId: idSchema.optional(),
  /** Giảm giá phiếu: kiểu + số người dùng nhập; `discount` = VND server tính. */
  discountType: amountValueTypeSchema.default('vnd'),
  discountValue: z.number().nonnegative().default(0),
  discount: z.number().nonnegative().default(0),
  expenses: z.array(receiptExpenseSchema).default([]),
  /** Tổng tiền hàng (sau giảm giá dòng, trước giảm giá phiếu). */
  goodsAmount: z.number().nonnegative().default(0),
  supplierExpense: z.number().nonnegative().default(0),
  otherExpense: z.number().nonnegative().default(0),
  /** Ghi chú theo hàng: drugId → ghi chú. */
  itemNotes: z.record(z.string(), z.string()).optional(),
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
  receiverId: idSchema.optional(),
  invoiceNo: z.string().optional(),
  receiptDate: z.string().min(1, 'Thiếu ngày nhập'),
  note: z.string().optional(),
  payNow: z.number().nonnegative('Tiền trả NCC không được âm').default(0),
  discountType: amountValueTypeSchema.default('vnd'),
  discountValue: z.number().nonnegative('Giảm giá không được âm').default(0),
  expenses: z.array(receiptExpenseInputSchema).default([]),
  itemNotes: z.record(z.string(), z.string()).optional(),
  lines: z.array(goodsReceiptLineInputSchema).min(1, 'Phiếu nhập phải có ít nhất một dòng'),
})
export type CreateGoodsReceiptInput = z.input<typeof createGoodsReceiptSchema>

/** Sửa phiếu ĐÃ NHẬP: chỉ người nhập, ngày nhập, ghi chú (KiotViet). Dùng ở Phần B. */
export const updateGoodsReceiptMetaSchema = z.object({
  receiverId: idSchema.optional(),
  receiptDate: z.string().min(1, 'Thiếu ngày nhập'),
  note: z.string().optional(),
})
export type UpdateGoodsReceiptMetaInput = z.infer<typeof updateGoodsReceiptMetaSchema>
