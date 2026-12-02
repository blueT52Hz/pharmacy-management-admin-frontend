import { z } from 'zod'

/**
 * Tóm tắt sức khỏe AI của khách (`GET /customer/:id/health-summary`). Khớp đúng kết quả BE:
 * - READY: có tóm tắt kèm nguồn.
 * - EMPTY: khách chưa có bệnh sử hợp lệ và chưa có dòng đơn (FE không hiện thẻ).
 * - UNAVAILABLE: AI tắt, chưa cấu hình hoặc lỗi (FE không hiện thẻ, danh sách bệnh sử gốc vẫn dùng được).
 * Mọi mảng luôn có mặt (có thể rỗng); mỗi ý có ít nhất một nguồn.
 */

/** `record`: bản bệnh sử (id khớp `HealthRecord.id`, cuộn tới được); `purchase`: dòng đơn (không có hàng để cuộn tới). */
export const healthSummarySourceSchema = z.object({
  kind: z.enum(['record', 'purchase']),
  id: z.string(),
  /** Ngày dạng `YYYY-MM-DD` (giờ VN). */
  date: z.string(),
})

export const healthSummaryItemSchema = z.object({
  text: z.string(),
  sources: z.array(healthSummarySourceSchema),
})

/** Các nhóm ý của một đối tượng, đúng khoá BE: Bệnh, Triệu chứng, Dị ứng, Bệnh nền, Thuốc. */
export const HEALTH_SUMMARY_CATEGORIES = ['conditions', 'symptoms', 'allergies', 'chronic', 'medications'] as const

export const healthSummarySubjectSchema = z.object({
  label: z.string(),
  aliases: z.array(z.string()),
  conditions: z.array(healthSummaryItemSchema),
  symptoms: z.array(healthSummaryItemSchema),
  allergies: z.array(healthSummaryItemSchema),
  chronic: z.array(healthSummaryItemSchema),
  medications: z.array(healthSummaryItemSchema),
})

export const healthSummaryResultSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('READY'),
    summary: z.object({ subjects: z.array(healthSummarySubjectSchema) }),
    generatedAt: z.string(),
  }),
  z.object({ status: z.literal('EMPTY') }),
  z.object({
    status: z.literal('UNAVAILABLE'),
    reason: z.enum(['DISABLED', 'NOT_CONFIGURED', 'FAILED']),
  }),
])

export type HealthSummarySource = z.infer<typeof healthSummarySourceSchema>
export type HealthSummaryItem = z.infer<typeof healthSummaryItemSchema>
export type HealthSummarySubject = z.infer<typeof healthSummarySubjectSchema>
export type HealthSummaryCategory = (typeof HEALTH_SUMMARY_CATEGORIES)[number]
export type HealthSummaryResult = z.infer<typeof healthSummaryResultSchema>
