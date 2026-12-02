import { z } from 'zod'
import { idSchema } from './common'

/** Giới hạn độ dài khớp BE (`health-record.constants.ts`). */
export const HEALTH_FOR_WHOM_MAX = 50
export const HEALTH_CONTENT_MAX = 4000
export const HEALTH_REASON_MAX = 300
/** Số bản tối đa khai kèm một đơn POS (BE `MAX_ORDER_HEALTH_RECORDS`). */
export const MAX_ORDER_HEALTH_RECORDS = 10
/** Nhãn mặc định, BE luôn trả đầu danh sách gợi ý. */
export const DEFAULT_FOR_WHOM = 'Bản thân'

/**
 * Một bản bệnh sử của khách. Chỉ thêm mới: không sửa, không xoá; chỉ có thể đánh dấu "không còn đúng"
 * (kèm lý do) và bản đã đánh dấu vẫn được giữ lại để tra cứu.
 */
export const healthRecordSchema = z.object({
  id: idSchema,
  /** Nhãn "Mua cho": Bản thân, Mẹ, Con trai... (gõ tự do). */
  forWhom: z.string(),
  content: z.string(),
  createdAt: z.string(),
  branchId: idSchema,
  branchName: z.string(),
  /** Rỗng khi người khai không còn trong hệ thống. */
  createdByName: z.string(),
  /** Có khi bản được khai ngay trong một đơn POS. */
  orderId: z.string().nullable(),
  invalidated: z.boolean(),
  invalidatedAt: z.string().nullable(),
  invalidReason: z.string().nullable(),
  invalidatedByName: z.string().nullable(),
})
export type HealthRecord = z.infer<typeof healthRecordSchema>

/** Ô nhập khi khai thêm một bản cho khách. `consent` chỉ cần khi khách chưa đồng ý lưu thông tin sức khoẻ. */
export const createHealthRecordSchema = z.object({
  forWhom: z.string().trim().min(1, 'Nhập "Mua cho"').max(HEALTH_FOR_WHOM_MAX, `Tối đa ${HEALTH_FOR_WHOM_MAX} ký tự`),
  content: z.string().trim().min(1, 'Nhập nội dung bệnh sử').max(HEALTH_CONTENT_MAX, `Tối đa ${HEALTH_CONTENT_MAX} ký tự`),
  consent: z.boolean().optional(),
})
export type CreateHealthRecordInput = z.infer<typeof createHealthRecordSchema>

/** Một bản khai ngay trong đơn POS (chưa có id, gửi cùng đơn). */
export const orderHealthDraftSchema = createHealthRecordSchema.pick({ forWhom: true, content: true })
export type OrderHealthDraft = z.infer<typeof orderHealthDraftSchema>

export const invalidateHealthRecordSchema = z.object({
  reason: z.string().trim().min(1, 'Nhập lý do').max(HEALTH_REASON_MAX, `Tối đa ${HEALTH_REASON_MAX} ký tự`),
})
export type InvalidateHealthRecordInput = z.infer<typeof invalidateHealthRecordSchema>

/** Gợi ý nhãn "Mua cho" của khách ("Bản thân" đầu, còn lại theo lần dùng gần nhất). */
export const forWhomLabelsSchema = z.array(z.string())

/** Gắn SĐT cho đơn đã lập ở dạng khách lẻ. */
export const attachOrderCustomerSchema = z.object({
  phone: z.string().trim().min(1, 'Nhập số điện thoại'),
  name: z.string().trim().max(150, 'Tối đa 150 ký tự').optional(),
})
export type AttachOrderCustomerInput = z.infer<typeof attachOrderCustomerSchema>

/** Kết quả gắn SĐT: khách của đơn + số bản bệnh sử chuyển về khách. */
export const attachOrderCustomerResultSchema = z.object({
  orderId: z.string(),
  customer: z.object({ id: z.string(), code: z.string(), name: z.string(), phone: z.string() }),
  movedHealthRecords: z.number(),
})
export type AttachOrderCustomerResult = z.infer<typeof attachOrderCustomerResultSchema>
