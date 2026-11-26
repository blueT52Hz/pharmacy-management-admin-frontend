import { z } from 'zod'
import { idSchema } from './common'

export const supplierPaymentMethodSchema = z.enum(['cash', 'transfer'])
export type SupplierPaymentMethod = z.infer<typeof supplierPaymentMethodSchema>
export const SUPPLIER_PAYMENT_METHOD_LABELS: Record<SupplierPaymentMethod, string> = {
  cash: 'Tiền mặt',
  transfer: 'Chuyển khoản',
}

/** Trạng thái chung của chứng từ công nợ (thanh toán, điều chỉnh): huỷ = không tính nhưng vẫn giữ. */
export const debtDocStatusSchema = z.enum(['completed', 'cancelled'])
export type DebtDocStatus = z.infer<typeof debtDocStatusSchema>

export const paymentAllocationSchema = z.object({
  receiptId: idSchema,
  amount: z.number().positive('Tiền trả phải lớn hơn 0'),
})
export type PaymentAllocation = z.infer<typeof paymentAllocationSchema>

/** Phiếu thanh toán NCC (TTPN…): tiền chi được phân bổ vào các phiếu nhập còn nợ. */
export const supplierPaymentSchema = z.object({
  id: idSchema,
  code: z.string(),
  supplierId: idSchema,
  /** Chi nhánh chi tiền. */
  branchId: idSchema,
  paidAt: z.string(),
  method: supplierPaymentMethodSchema,
  /** = tổng các dòng phân bổ. */
  amount: z.number(),
  allocations: z.array(paymentAllocationSchema),
  note: z.string(),
  /** manual: lập từ nút Thanh toán; receipt: tự sinh khi xác nhận phiếu nhập có "Tiền trả NCC". */
  source: z.enum(['manual', 'receipt']),
  receiptId: idSchema.optional(),
  status: debtDocStatusSchema,
  createdBy: idSchema,
  createdAt: z.string(),
  cancelledBy: idSchema.optional(),
  cancelledAt: z.string().optional(),
})
export type SupplierPayment = z.infer<typeof supplierPaymentSchema>

export const createSupplierPaymentSchema = z.object({
  supplierId: idSchema,
  branchId: idSchema,
  paidAt: z.string().min(1, 'Thiếu thời gian'),
  method: supplierPaymentMethodSchema,
  note: z.string().trim().max(500, 'Tối đa 500 ký tự'),
  allocations: z.array(paymentAllocationSchema).min(1, 'Chưa phân bổ vào phiếu nhập nào'),
})
export type CreateSupplierPaymentInput = z.infer<typeof createSupplierPaymentSchema>

/** Chi tiết để xem: kèm tên/mã đã tra sẵn. */
export const supplierPaymentDetailSchema = supplierPaymentSchema.extend({
  supplierName: z.string(),
  branchName: z.string(),
  createdByName: z.string(),
  allocations: z.array(paymentAllocationSchema.extend({ receiptCode: z.string() })),
  /** Người đang xem huỷ được không (quyền + truy cập mọi chi nhánh liên quan) — server tính. */
  canCancel: z.boolean().default(false),
  /**
   * BE 19/11 (N7): phiếu chi nhiều chi nhánh mà người xem chỉ thấy phần chi nhánh mình — `allocations`, `amount`
   * chỉ gồm phần đó. Mock: false.
   */
  partial: z.boolean().default(false),
})
export type SupplierPaymentDetail = z.infer<typeof supplierPaymentDetailSchema>
