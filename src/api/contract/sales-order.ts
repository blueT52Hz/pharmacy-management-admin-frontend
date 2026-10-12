import { z } from 'zod'
import { idSchema } from './common'
import {
  interactionOverrideInputSchema,
  interactionOverrideSchema,
} from './interaction'

export const salesOrderStatusSchema = z.enum(['draft', 'completed', 'voided'])
export type SalesOrderStatus = z.infer<typeof salesOrderStatusSchema>

export const SALES_ORDER_STATUS_LABELS: Record<SalesOrderStatus, string> = {
  draft: 'Nháp',
  completed: 'Đã hoàn tất',
  voided: 'Đã huỷ',
}

export const paymentMethodSchema = z.enum(['cash', 'transfer', 'card'])
export type PaymentMethod = z.infer<typeof paymentMethodSchema>

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Tiền mặt',
  transfer: 'Chuyển khoản',
  card: 'Thẻ',
}

/** Một dòng bán đã rút từ lô nào, bao nhiêu. FEFO sinh ra bản ghi này. */
export const salesOrderAllocationSchema = z.object({
  id: idSchema,
  lineId: idSchema,
  lotId: idSchema,
  qtyInBase: z.number().int().positive(),
})
export type SalesOrderAllocation = z.infer<typeof salesOrderAllocationSchema>

export const salesOrderLineSchema = z.object({
  id: idSchema,
  orderId: idSchema,
  drugId: idSchema,
  unitId: idSchema,
  qty: z.number().positive('Số lượng phải lớn hơn 0'),
  qtyInBase: z.number().int().positive(),
  unitPrice: z.number().nonnegative(),
  lineAmount: z.number().nonnegative(),
})
export type SalesOrderLine = z.infer<typeof salesOrderLineSchema>

export const salesOrderSchema = z.object({
  id: idSchema,
  code: z.string().min(1),
  branchId: idSchema,
  customerId: idSchema.optional(),
  soldAt: z.string().min(1),
  status: salesOrderStatusSchema,
  subtotal: z.number().nonnegative(),
  discount: z.number().nonnegative(),
  total: z.number().nonnegative(),
  paymentMethod: paymentMethodSchema,
  note: z.string().optional(),
  createdBy: idSchema,
  /** Có khi dược sĩ ghi đè cảnh báo major lúc bán. */
  interactionOverride: interactionOverrideSchema.optional(),
  /** Bảng giá dùng lúc bán; tên chụp lại để hoá đơn cũ vẫn đúng khi bảng bị xoá/đổi tên. */
  priceBookId: idSchema.optional(),
  priceBookName: z.string().optional(),
})
export type SalesOrder= z.infer<typeof salesOrderSchema>

export const salesOrderDetailSchema = salesOrderSchema.extend({
  lines: z.array(
    salesOrderLineSchema.extend({
      allocations: z.array(salesOrderAllocationSchema),
    })
  ),
})
export type SalesOrderDetail = z.infer<typeof salesOrderDetailSchema>

/** Dòng lúc nhập liệu: server tính qtyInBase, unitPrice, lineAmount. */
export const salesOrderLineInputSchema = z.object({
  drugId: idSchema,
  unitId: idSchema,
  qty: z.number().positive('Số lượng phải lớn hơn 0'),
})
export type SalesOrderLineInput = z.infer<typeof salesOrderLineInputSchema>

export const createSalesOrderSchema = z.object({
  branchId: idSchema,
  customerId: idSchema.optional(),
  paymentMethod: paymentMethodSchema,
  discount: z.number().nonnegative('Giảm giá không được âm').default(0),
  note: z.string().optional(),
  priceBookId: idSchema.optional(),
  /** Không có byUserId/at — server tự điền từ người đăng nhập. */
  interactionOverride: interactionOverrideInputSchema.optional(),
  lines: z.array(salesOrderLineInputSchema).min(1,'Hoá đơn phải có ít nhất một dòng'),
})
export type CreateSalesOrderInput = z.infer<typeof createSalesOrderSchema>

/** Xem trước FEFO sẽ rút lô nào — gọi trước khi hoàn tất để hiện cho người bán. */
export const allocationPreviewSchema = z.object({
  drugId: idSchema,
  unitId: idSchema,
  qtyInBase: z.number().int(),
  /** Rỗng khi không đủ tồn. */
  allocations: z.array(
    z.object({
      lotId: idSchema,
      lotNumber: z.string(),
      expDate: z.string(),
      qtyInBase: z.number().int().positive(),
    })
  ),
  availableQty: z.number().int(),
  shortfall: z.number().int(),
})
export type AllocationPreview = z.infer<typeof allocationPreviewSchema>

export const previewAllocationRequestSchema = z.object({
  branchId: idSchema,
  lines: z.array(salesOrderLineInputSchema).min(1),
})
export type PreviewAllocationRequest = z.infer<typeof previewAllocationRequestSchema>
