import { z } from 'zod'
import { idSchema } from './common'
import { dqgTxStatusSchema } from './dqg'
import { paginatedSchema } from './pagination'
import { amountValueTypeSchema } from './purchase-expense-type'
import { supplierPaymentMethodSchema } from './supplier-payment'

/** 3 trạng thái như KiotViet: Phiếu tạm → Đã trả hàng (đã trừ tồn, giảm nợ) | Đã hủy. */
export const purchaseReturnStatusSchema = z.enum(['draft', 'completed', 'cancelled'])
export type PurchaseReturnStatus = z.infer<typeof purchaseReturnStatusSchema>

export const PURCHASE_RETURN_STATUS_LABELS: Record<PurchaseReturnStatus, string> = {
  draft: 'Phiếu tạm',
  completed: 'Đã trả hàng',
  cancelled: 'Đã hủy',
}

/** Một dòng = một LÔ; SL theo đơn vị gốc. goodsReceiptLineId có khi trả theo phiếu nhập. */
export const purchaseReturnLineSchema = z.object({
  id: idSchema,
  returnId: idSchema,
  drugId: idSchema,
  lotId: idSchema,
  qty: z.number().int().positive(),
  /** "Giá nhập" / đơn vị gốc, chụp lúc lưu: giá vốn dòng phiếu gốc (đã phân bổ) hoặc giá vốn hiện tại. */
  unitCost: z.number().nonnegative(),
  /** "Giá trả lại" / đơn vị gốc. */
  returnPrice: z.number().nonnegative(),
  /** = round(qty × returnPrice), server tính. */
  lineAmount: z.number().nonnegative(),
  goodsReceiptLineId: idSchema.optional(),
})
export type PurchaseReturnLine = z.infer<typeof purchaseReturnLineSchema>

export const purchaseReturnLineViewSchema = purchaseReturnLineSchema.extend({
  drugCode: z.string(),
  drugName: z.string(),
  unitName: z.string(),
  lotNumber: z.string(),
  expDate: z.string(),
})
export type PurchaseReturnLineView = z.infer<typeof purchaseReturnLineViewSchema>

/** "Chi phí nhập hoàn lại": BẢN CHỤP chi phí trả NCC của phiếu gốc. */
export const purchaseReturnExpenseSchema = z.object({
  expenseTypeId: idSchema,
  code: z.string(),
  name: z.string(),
  /** "Đã tính khi nhập" (chỉ hiển thị). */
  receivedAmount: z.number().nonnegative(),
  /** "Chi trên phiếu trả". */
  amount: z.number().nonnegative(),
})
export type PurchaseReturnExpense = z.infer<typeof purchaseReturnExpenseSchema>

export const purchaseReturnSchema = z.object({
  id: idSchema,
  code: z.string().min(1),
  branchId: idSchema,
  supplierId: idSchema,
  goodsReceiptId: idSchema.optional(),
  /** Người trả (KiotViet). */
  returnerId: idSchema,
  /** Thời gian trả (ISO). */
  returnedAt: z.string().min(1, 'Thiếu thời gian trả'),
  status: purchaseReturnStatusSchema,
  note: z.string().optional(),
  itemNotes: z.record(z.string(), z.string()).optional(),
  discountType: amountValueTypeSchema.default('vnd'),
  discountValue: z.number().nonnegative().default(0),
  /** VND, server tính. */
  discount: z.number().nonnegative().default(0),
  refundExpenses: z.array(purchaseReturnExpenseSchema).default([]),
  /** Tổng tiền hàng = Σ lineAmount. */
  goodsAmount: z.number().nonnegative(),
  /** Σ chi phí nhập hoàn lại. */
  refundExpense: z.number().nonnegative(),
  /** NCC cần trả = goodsAmount − discount + refundExpense. */
  totalAmount: z.number().nonnegative(),
  /** Tiền NCC trả (hoàn cho nhà thuốc). */
  supplierPaid: z.number().nonnegative().default(0),
  payMethod: supplierPaymentMethodSchema.default('cash'),
  /** Tính vào công nợ = totalAmount − supplierPaid. */
  debtAmount: z.number(),
  createdBy: idSchema,
  createdAt: z.string(),
  updatedAt: z.string().optional(),
  completedBy: idSchema.optional(),
  completedAt: z.string().optional(),
  cancelledBy: idSchema.optional(),
  cancelledAt: z.string().optional(),
  /** ☆ đánh dấu ở danh sách (KiotViet). */
  isFavourite: z.boolean().optional(),
  /** Chế độ BE: lý do trả hàng (BE bắt buộc ≤1000), lý do huỷ phiếu. Mock không có. */
  reason: z.string().optional(),
  cancelReason: z.string().optional(),
})
export type PurchaseReturn =z.infer<typeof purchaseReturnSchema>

export const purchaseReturnSummarySchema = purchaseReturnSchema.extend({
  supplierCode: z.string(),
  supplierName: z.string(),
  branchName: z.string(),
  createdByName: z.string(),
  returnerName: z.string(),
  completedByName: z.string().optional(),
  cancelledByName: z.string().optional(),
  goodsReceiptCode: z.string().optional(),
  /** Tổng SL (đơn vị gốc) và số mặt hàng (thuốc, không đếm lô). */
  totalQty: z.number(),
  itemCount: z.number().int(),
  dqgStatus: dqgTxStatusSchema.optional(),
})
export type PurchaseReturnSummary = z.infer<typeof purchaseReturnSummarySchema>

export const purchaseReturnDetailSchema = purchaseReturnSummarySchema.extend({
  lines: z.array(purchaseReturnLineViewSchema),
})
export type PurchaseReturnDetail = z.infer<typeof purchaseReturnDetailSchema>

/** Trang danh sách + dòng tổng của MỌI phiếu khớp lọc (trừ phiếu hủy). */
export const purchaseReturnPageSchema = paginatedSchema(purchaseReturnSummarySchema).extend({
  summary: z.object({
    goodsAmount: z.number(),
    discount: z.number(),
    refundExpense: z.number(),
    totalAmount: z.number(),
    supplierPaid: z.number(),
    totalQty: z.number(),
  }),
})
export type PurchaseReturnPage = z.infer<typeof purchaseReturnPageSchema>

/** Cột sắp xếp được (KiotViet: Mã trả hàng nhập, Thời gian). */
export const purchaseReturnSortSchema = z.enum(['code', 'returnedAt'])

export const purchaseReturnLineInputSchema = z.object({
  lotId: idSchema,
  qty: z.number().int().positive('Số lượng phải lớn hơn 0'),
  returnPrice: z.number().nonnegative('Giá trả lại không được âm'),
  goodsReceiptLineId: idSchema.optional(),
})
export type PurchaseReturnLineInput = z.infer<typeof purchaseReturnLineInputSchema>

/** Mã tự gõ (KiotViet): để trống = hệ thống tự sinh THN…. */
const codeSchema = z.string().trim().max(40, 'Mã phiếu tối đa 40 ký tự').optional()

export const createPurchaseReturnSchema = z.object({
  code: codeSchema,
  branchId: idSchema,
  supplierId: idSchema,
  goodsReceiptId: idSchema.optional(),
  returnerId: idSchema,
  returnedAt: z.string().min(1, 'Thiếu thời gian trả'),
  note: z.string().max(500, 'Ghi chú tối đa 500 ký tự').optional(),
  /** Chế độ BE: lý do trả hàng (bắt buộc ở BE). */
  reason: z.string().max(1000, 'Lý do tối đa 1000 ký tự').optional(),
  itemNotes: z.record(z.string(), z.string().trim().max(200, 'Ghi chú hàng tối đa 200 ký tự')).optional(),
  discountType: amountValueTypeSchema.default('vnd'),
  discountValue: z.number().nonnegative('Giảm giá không được âm').default(0),
  refundExpenses: z.array(z.object({ expenseTypeId: idSchema, amount: z.number().nonnegative() })).default([]),
  supplierPaid: z.number().nonnegative('Tiền NCC trả không được âm').default(0),
  payMethod: supplierPaymentMethodSchema.default('cash'),
  lines: z.array(purchaseReturnLineInputSchema).min(1, 'Phiếu chưa có hàng nào'),
})
export type CreatePurchaseReturnInput = z.input<typeof createPurchaseReturnSchema>

/** Lưu tạm lần sau: THAY TOÀN BỘ. Mã rỗng = giữ mã cũ. Không đổi chi nhánh. */
export const updatePurchaseReturnSchema = createPurchaseReturnSchema.omit({ branchId: true })
export type UpdatePurchaseReturnInput = z.input<typeof updatePurchaseReturnSchema>

/** Phiếu ĐÃ TRẢ: chỉ sửa Người trả, Thời gian, Ghi chú. */
export const updatePurchaseReturnMetaSchema = z.object({
  returnerId: idSchema,
  returnedAt: z.string().min(1, 'Thiếu thời gian trả'),
  note: z.string().max(500, 'Ghi chú tối đa 500 ký tự').optional(),
})
export type UpdatePurchaseReturnMetaInput = z.infer<typeof updatePurchaseReturnMetaSchema>

/** details của lỗi INSUFFICIENT_STOCK / RETURN_EXCEEDS_RECEIVED. */
export const purchaseReturnShortageSchema = z.object({
  lotId: idSchema,
  goodsReceiptLineId: idSchema.optional(),
  lotNumber: z.string(),
  drugName: z.string(),
  requested: z.number().int(),
  available: z.number().int(),
})
export type PurchaseReturnShortage = z.infer<typeof purchaseReturnShortageSchema>

/** Một dòng lô của phiếu nhập gốc + còn trả được bao nhiêu (đơn vị gốc). */
export const returnableLineSchema = z.object({
  goodsReceiptLineId: idSchema,
  drugId: idSchema,
  lotId: idSchema,
  drugCode: z.string(),
  drugName: z.string(),
  unitName: z.string(),
  lotNumber: z.string(),
  expDate: z.string(),
  /** Giá vốn / đơn vị gốc của dòng nhập (đã phân bổ giảm giá + chi phí). */
  unitCost: z.number(),
  received: z.number().int(),
  returned: z.number().int(),
  lotStock: z.number().int(),
  /** = max(0, min(received − returned, lotStock)). */
  maxReturnable: z.number().int(),
})
export type ReturnableLine = z.infer<typeof returnableLineSchema>

export const returnableReceiptSchema = z.object({
  receiptId: idSchema,
  receiptCode: z.string(),
  branchId: idSchema,
  supplierId: idSchema,
  supplierName: z.string(),
  /** Tổng tiền hàng phiếu gốc — mẫu số chia tỷ lệ chi phí hoàn lại. */
  goodsAmount: z.number(),
  lines: z.array(returnableLineSchema),
  /**
   * Chi phí trả NCC của phiếu gốc có loại bật "Hoàn lại khi trả hàng nhập".
   * remaining = receivedAmount − đã hoàn ở các phiếu trả đã Hoàn thành của cùng phiếu nhập (trần "Chi trên phiếu trả").
   */
  expenses: z.array(
    z.object({
      expenseTypeId: idSchema, code: z.string(), name: z.string(),
      receivedAmount: z.number(), remaining: z.number(),
    })
  ),
})
export type ReturnableReceipt = z.infer<typeof returnableReceiptSchema>
