import { z } from 'zod'
import { idSchema } from './common'

export const amountValueTypeSchema = z.enum(['vnd', 'pct'])
export const expenseKindSchema = z.enum(['supplier', 'other'])

export const EXPENSE_KIND_LABELS: Record<z.infer<typeof expenseKindSchema>, string> = {
  supplier: 'Chi phí nhập trả nhà cung cấp',
  other: 'Chi phí nhập khác',
}

/** Loại chi phí nhập hàng (KiotViet Thiết lập → Mua hàng → Quản lý chi phí nhập hàng). */
export const purchaseExpenseTypeSchema = z.object({
  id: idSchema,
  code: z.string().min(1),
  name: z.string().min(1, 'Thiếu tên chi phí'),
  valueType: amountValueTypeSchema,
  value: z.number().nonnegative('Giá trị không được âm'),
  kind: expenseKindSchema,
  /** "Tự động áp dụng khi nhập hàng". */
  autoApply: z.boolean(),
  /** "Hoàn lại khi trả hàng nhập" — lưu sẵn, dùng khi có Trả hàng nhập. */
  refundOnReturn: z.boolean(),
  scope: z.enum(['all', 'branches']),
  branchIds: z.array(idSchema),
  isActive: z.boolean(),
  createdAt: z.string(),
})
export type PurchaseExpenseType = z.infer<typeof purchaseExpenseTypeSchema>

export const purchaseExpenseTypeInputSchema = purchaseExpenseTypeSchema
  .omit({ id: true, code: true, isActive: true, createdAt: true })
  .superRefine((v, ctx) => {
    if (v.valueType === 'pct' && v.value > 100) {
      ctx.addIssue({ code: 'custom', path: ['value'], message: 'Phần trăm không vượt quá 100' })
    }
    if (v.scope === 'branches' && v.branchIds.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['branchIds'], message: 'Chọn ít nhất một chi nhánh' })
    }
  })
export type PurchaseExpenseTypeInput = z.infer<typeof purchaseExpenseTypeInputSchema>

/** Chi phí trên phiếu: BẢN CHỤP loại chi phí lúc lập phiếu — sửa/ngừng danh mục không đổi phiếu cũ. */
export const receiptExpenseSchema = z.object({
  expenseTypeId: idSchema,
  code: z.string(),
  name: z.string(),
  kind: expenseKindSchema,
  valueType: amountValueTypeSchema,
  value: z.number().nonnegative(),
  amount: z.number().nonnegative(),
})
export type ReceiptExpense = z.infer<typeof receiptExpenseSchema>

/** Client chỉ gửi loại + mức chi; server chụp tên/mã/kind và tính amount. */
export const receiptExpenseInputSchema = receiptExpenseSchema
  .pick({ expenseTypeId: true, valueType: true, value: true })
  // Chế độ BE: BE không có danh mục loại chi phí → FE gửi kèm bản chụp mã/tên/kind (mock bỏ qua).
  .extend({ code: z.string().optional(), name: z.string().optional(), kind: expenseKindSchema.optional() })
export type ReceiptExpenseInput = z.infer<typeof receiptExpenseInputSchema>
