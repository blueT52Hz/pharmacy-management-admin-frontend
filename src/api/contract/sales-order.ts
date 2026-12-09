import { z } from 'zod'
import { idSchema } from './common'
import { dqgLockShape } from './dqg'
import { HEALTH_FOR_WHOM_MAX, MAX_ORDER_HEALTH_RECORDS, orderHealthDraftSchema } from './health-record'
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

export const paymentMethodSchema = z.enum(['cash', 'transfer', 'card', 'wallet'])
export type PaymentMethod = z.infer<typeof paymentMethodSchema>

/** BE chỉ nhận tiền mặt / chuyển khoản / thẻ — "Ví" chỉ có ở chế độ mock, ẩn khi chạy BE thật. */
export const BE_PAYMENT_METHODS = ['cash', 'transfer', 'card'] as const satisfies readonly PaymentMethod[]
export type BePaymentMethod = (typeof BE_PAYMENT_METHODS)[number]
export const isBePaymentMethod = (m: PaymentMethod): m is BePaymentMethod => m !== 'wallet'

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Tiền mặt',
  transfer: 'Chuyển khoản',
  card: 'Thẻ',
  wallet: 'Ví',
}

/** Kênh bán (ô hình người đi bộ ở khung thanh toán KiotViet). */
export const salesChannelSchema = z.enum(['direct', 'facebook', 'zalo', 'other'])
export type SalesChannel = z.infer<typeof salesChannelSchema>

export const SALES_CHANNEL_LABELS: Record<SalesChannel, string> = {
  direct: 'Bán trực tiếp',
  facebook: 'Facebook',
  zalo: 'Zalo',
  other: 'Khác',
}

/** Một khoản thanh toán khi khách trả bằng nhiều phương thức. */
export const salePaymentSchema = z.object({
  method: paymentMethodSchema,
  amount: z.number().positive('Số tiền phải lớn hơn 0'),
})
export type SalePayment = z.infer<typeof salePaymentSchema>

/**
 * Một lượt tiền của hoá đơn BE (`payments[]`): `payment` = thu của khách, `refund` = hoàn cho khách khi huỷ hoá đơn
 * đã thu (lỗi bảo mật #1, 2026-11-05). Chỉ chế độ BE có; mock bỏ qua.
 */
export const paymentEntrySchema = z.object({
  id: z.string(),
  kind: z.enum(['payment', 'refund']),
  method: paymentMethodSchema,
  amount: z.number().nonnegative(),
  at: z.string().optional(),
  transactionCode: z.string().optional(),
  /** BE 20/11: người thu / hoàn lượt này (khác người lập = thu hộ). */
  byId: z.string().optional(),
  byName: z.string().optional(),
})
export type PaymentEntry = z.infer<typeof paymentEntrySchema>

/** Thông tin đơn thuốc khi tích "Bán thuốc theo đơn" ở màn bán hàng (KiotViet nhà thuốc). */
export const salePrescriptionSchema = z.object({
  /** Mã đơn thuốc (mã đơn quốc gia nếu có). */
  code: z.string().optional(),
  prescribedAt: z.string().optional(),
  doctorName: z.string().trim().min(1, 'Nhập tên bác sĩ kê đơn'),
  facility: z.string().optional(),
  diagnosis: z.string().optional(),
})
export type SalePrescription = z.infer<typeof salePrescriptionSchema>

/** Một dòng bán đã rút từ lô nào, bao nhiêu. FEFO sinh ra bản ghi này. */
export const salesOrderAllocationSchema = z.object({
  id: idSchema,
  lineId: idSchema,
  lotId: idSchema,
  qtyInBase: z.number().int().positive(),
  /** Chỉ BE có (chụp từ lô BE); mock bỏ qua → UI tra lô như cũ. */
  lotNumber: z.string().optional(),
  expDate: z.string().optional(),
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
  /** Tên thuốc/đơn vị chụp lúc bán — chỉ BE có. */
  drugName: z.string().optional(),
  unitName: z.string().optional(),
  /** Đơn giá theo bảng giá khi người bán sửa giá/giảm giá dòng (unitPrice là giá bán thực). */
  listPrice: z.number().nonnegative().optional(),
  /** Ghi chú dòng (menu ⋮ → Ghi chú). */
  note: z.string().optional(),
  /** Nhãn "Mua cho" của dòng (chỉ BE có). */
  forWhom: z.string().optional(),
  /** Chỉ đọc: bảng giá đã cho giá dòng của đơn CŨ (id + tên chụp lại); đơn mới = null/thiếu. */
  priceBookId: idSchema.nullish(),
  priceBookName: z.string().nullish(),
})
export type SalesOrderLine= z.infer<typeof salesOrderLineSchema>

export const salesOrderSchema = z.object({
  ...dqgLockShape,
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
  /**
   * Khách đã trả (≤ total). Thiếu = trả đủ (hoá đơn cũ). total − paidAmount
   * là phần ghi vào công nợ khách hàng (chỉ khi có khách, không ghi nợ khách lẻ).
   */
  paidAmount: z.number().nonnegative().optional(),
  /** Có khi bán theo đơn thuốc. */
  prescription: salePrescriptionSchema.optional(),
  /** Người bán chọn ở khung thanh toán; thiếu = người lập (createdBy). */
  sellerId: idSchema.optional(),
  channel: salesChannelSchema.optional(),
  /** Có khi trả bằng nhiều phương thức; paymentMethod là khoản lớn nhất. */
  payments: z.array(salePaymentSchema).optional(),
  note: z.string().optional(),
  createdBy: idSchema,
  /** Có khi dược sĩ ghi đè cảnh báo major lúc bán. */
  interactionOverride: interactionOverrideSchema.optional(),
  /** Chỉ đọc: bảng giá dùng lúc bán của đơn CŨ (tên chụp lại); đơn mới không có. */
  priceBookId: idSchema.optional(),
  priceBookName: z.string().optional(),
  /** Trường chỉ BE có (đợt 7); mock bỏ qua. */
  customerName: z.string().optional(),
  customerPhone: z.string().optional(),
  staffName: z.string().optional(),
  cancelReason: z.string().optional(),
  cancelledAt: z.string().optional(),
  /** BE 20/11: người huỷ (đơn tự huỷ do quá hạn = tài khoản hệ thống). */
  cancelledById: z.string().optional(),
  cancelledByName: z.string().optional(),
  prescriptionCode: z.string().optional(),
  prescriberName: z.string().optional(),
  /** 'YYYY-MM-DD'. */
  prescribedAt: z.string().optional(),
  prescriptionFacility: z.string().optional(),
  prescriptionDiagnosis: z.string().optional(),
  transactionCode: z.string().optional(),
  /** BE: các lượt thu/hoàn theo thời gian (xem `paymentEntrySchema`). */
  paymentHistory: z.array(paymentEntrySchema).optional(),
  lineCount: z.number().int().optional(),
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
  /** Giá bán người bán sửa/giảm trên dòng; thiếu = giá chung của đơn vị. */
  salePrice: z.number().nonnegative('Giá bán không được âm').optional(),
  note: z.string().optional(),
  /** Nhãn "Mua cho" (≤ 50 ký tự, gõ tự do); trống = không gắn nhãn. Chỉ chế độ BE gửi. */
  forWhom: z.string().max(HEALTH_FOR_WHOM_MAX).optional(),
})
export type SalesOrderLineInput = z.infer<typeof salesOrderLineInputSchema>

export const createSalesOrderSchema = z.object({
  branchId: idSchema,
  customerId: idSchema.optional(),
  /** Chỉ chế độ BE: SĐT/tên khách gửi BE (khách BE ≠ khách mock); mock bỏ qua. */
  customerPhone: z.string().optional(),
  customerName: z.string().optional(),
  paymentMethod: paymentMethodSchema,
  discount: z.number().nonnegative('Giảm giá không được âm').default(0),
  /** Tiền khách đưa; thiếu = trả đủ. Đưa dư thì server chỉ ghi bằng tổng tiền (phần dư là tiền thừa). */
  paidAmount: z.number().nonnegative('Tiền khách trả không được âm').optional(),
  /** Chế độ BE: mọi trường tuỳ chọn, `doctorName` gửi lên thành `prescriberName`. */
  prescription: salePrescriptionSchema.optional(),
  sellerId: idSchema.optional(),
  channel: salesChannelSchema.optional(),
  payments: z.array(salePaymentSchema).optional(),
  note: z.string().optional(),
  /** Không có byUserId/at — server tự điền từ người đăng nhập. */
  interactionOverride: interactionOverrideInputSchema.optional(),
  /** Chỉ chế độ BE: bệnh sử khai ngay trong đơn (tối đa 10) + đồng ý lưu thông tin sức khoẻ. */
  healthRecords: z.array(orderHealthDraftSchema).max(MAX_ORDER_HEALTH_RECORDS).optional(),
  healthConsent: z.boolean().optional(),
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
