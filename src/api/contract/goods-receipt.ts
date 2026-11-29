import { z } from 'zod'
import { idSchema } from './common'
import { dqgLockShape } from './dqg'
import { paginatedSchema } from './pagination'
import { amountValueTypeSchema, receiptExpenseInputSchema, receiptExpenseSchema } from './purchase-expense-type'
import { debtDocStatusSchema, supplierPaymentMethodSchema } from './supplier-payment'

export const goodsReceiptStatusSchema = z.enum(['draft', 'confirmed', 'cancelled'])
export type GoodsReceiptStatus = z.infer<typeof goodsReceiptStatusSchema>

// Nhãn theo KiotViet (enum giữ nguyên).
export const GOODS_RECEIPT_STATUS_LABELS: Record<GoodsReceiptStatus, string> = {
  draft: 'Phiếu tạm',
  confirmed: 'Đã nhập hàng',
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
  ...dqgLockShape,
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
  /** Hình thức trả NCC khi xác nhận (KiotViet: Tiền mặt / Chuyển khoản). */
  payMethod: supplierPaymentMethodSchema.default('cash'),
  /** Server ghi lúc xác nhận — mốc của dòng "Nhập hàng" trong sổ nợ NCC. */
  confirmedAt: z.string().optional(),
  /** Thời gian tạo / cập nhật phiếu (ISO) — cột tùy chọn ở danh sách. Phiếu seed có thể thiếu. */
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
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
  // --- Trường chỉ có ở chế độ BE (đợt 4); mock không trả nên đều tuỳ chọn ---
  /** VAT (VND) cộng vào "Cần trả NCC". */
  vatAmount: z.number().nonnegative().optional(),
  supplierInvoiceDate: z.string().optional(),
  /** Ngày nhận hàng thực tế (BE `receivedAt`). */
  receivedAt: z.string().optional(),
  cancelReason: z.string().optional(),
  cancelledAt: z.string().optional(),
  cancelledByName: z.string().optional(),
  confirmedByName: z.string().optional(),
  paymentStatus: z.enum(['UNPAID', 'PARTIAL', 'PAID']).optional(),
  /** Cảnh báo BE sau tạo/sửa/xác nhận (vd lô cận date). */
  warnings: z.array(z.string()).optional(),
})
export type GoodsReceipt = z.infer<typeof goodsReceiptSchema>

/** Dòng kèm tên tra sẵn (server) — panel chi tiết, xuất file. Default '' để parse phản hồi cũ. */
export const goodsReceiptLineViewSchema = goodsReceiptLineSchema.extend({
  drugCode: z.string().default(''),
  drugName: z.string().default(''),
  unitName: z.string().default(''),
})
export type GoodsReceiptLineView = z.infer<typeof goodsReceiptLineViewSchema>

/** Phiếu kèm tên tra sẵn cho danh sách (KiotViet: Mã NCC, Nhà cung cấp, Người nhập…). */
export const goodsReceiptSummarySchema = goodsReceiptSchema.extend({
  supplierCode: z.string().default(''),
  supplierName: z.string().default(''),
  branchName: z.string().default(''),
  createdByName: z.string().default(''),
  receiverName: z.string().default(''),
  /** Tổng SL (theo ĐVT từng dòng) và số mặt hàng (thuốc + ĐVT, không đếm lô). */
  totalQty: z.number().default(0),
  itemCount: z.number().int().default(0),
})
export type GoodsReceiptSummary = z.infer<typeof goodsReceiptSummarySchema>

export const goodsReceiptWithLinesSchema = goodsReceiptSummarySchema.extend({
  /** Σ tiền phiếu trả NCC đã bù vào nợ phiếu này (nợ thật = totalAmount − returnedAmount). BE cũ không trả → 0. */
  returnedAmount: z.number().default(0),
  lines: z.array(goodsReceiptLineViewSchema),
})
export type GoodsReceiptWithLines = z.infer<typeof goodsReceiptWithLinesSchema>

/** Trang danh sách + dòng tổng của MỌI phiếu khớp lọc (không chỉ trang hiện tại). */
export const goodsReceiptPageSchema = paginatedSchema(goodsReceiptSummarySchema).extend({
  summary: z.object({
    totalAmount: z.number(),
    goodsAmount: z.number(),
    discount: z.number(),
    paidAmount: z.number(),
    totalQty: z.number(),
  }),
})
export type GoodsReceiptPage = z.infer<typeof goodsReceiptPageSchema>

/** Cột sắp xếp được (KiotViet: Mã nhập hàng, Thời gian). */
export const goodsReceiptSortSchema = z.enum(['code', 'receiptDate'])
export type GoodsReceiptSort = z.infer<typeof goodsReceiptSortSchema>

/** Một phiếu thanh toán NCC đã phân bổ vào phiếu nhập (tab Lịch sử thanh toán). amount = phần phân bổ. */
export const goodsReceiptPaymentRowSchema = z.object({
  id: idSchema,
  code: z.string(),
  paidAt: z.string(),
  method: supplierPaymentMethodSchema,
  amount: z.number(),
  status: debtDocStatusSchema,
  createdByName: z.string(),
})
export type GoodsReceiptPaymentRow = z.infer<typeof goodsReceiptPaymentRowSchema>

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
  payMethod: supplierPaymentMethodSchema.default('cash'),
  discountType: amountValueTypeSchema.default('vnd'),
  discountValue: z.number().nonnegative('Giảm giá không được âm').default(0),
  expenses: z.array(receiptExpenseInputSchema).default([]),
  itemNotes: z.record(z.string(), z.string()).optional(),
  /** Chỉ chế độ BE: VAT (VND) và ngày hoá đơn NCC. */
  vatAmount: z.number().nonnegative().optional(),
  supplierInvoiceDate: z.string().optional(),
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
