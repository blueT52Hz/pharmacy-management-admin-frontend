import { z } from 'zod'
import { idSchema } from './common'
import { debtDocStatusSchema } from './supplier-payment'

/** Phiếu điều chỉnh nợ NCC (DCN…): đặt số nợ mới; tác động tổng nợ, không vào từng phiếu nhập. */
export const supplierDebtAdjustmentSchema = z.object({
  id: idSchema,
  code: z.string(),
  supplierId: idSchema,
  branchId: idSchema,
  adjustedAt: z.string(),
  debtBefore: z.number(),
  debtAfter: z.number(),
  /** = debtAfter − debtBefore. */
  delta: z.number(),
  note: z.string(),
  status: debtDocStatusSchema,
  createdBy: idSchema,
  createdAt: z.string(),
  cancelledBy: idSchema.optional(),
  cancelledAt: z.string().optional(),
})
export type SupplierDebtAdjustment = z.infer<typeof supplierDebtAdjustmentSchema>

export const createSupplierDebtAdjustmentSchema = z.object({
  supplierId: idSchema,
  branchId: idSchema,
  adjustedAt: z.string().min(1, 'Thiếu ngày điều chỉnh'),
  debtAfter: z.number().nonnegative('Nợ sau điều chỉnh không được âm'),
  /** Chỉ chế độ BE: nợ của chi nhánh mà người dùng đã thấy; lệch nợ thật → BE trả DEBT_CHANGED (1715). Mock bỏ qua. */
  expectedDebtBefore: z.number().optional(),
  note: z.string().trim().min(1, 'Nhập mô tả lý do điều chỉnh').max(500, 'Tối đa 500 ký tự'),
})
export type CreateSupplierDebtAdjustmentInput = z.infer<typeof createSupplierDebtAdjustmentSchema>

export const supplierDebtAdjustmentDetailSchema = supplierDebtAdjustmentSchema.extend({
  supplierName: z.string(),
  branchName: z.string(),
  createdByName: z.string(),
})
export type SupplierDebtAdjustmentDetail = z.infer<typeof supplierDebtAdjustmentDetailSchema>
