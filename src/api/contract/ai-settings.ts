import { z } from 'zod'
import { isHttpsUrl } from './ocr-base-url'

/**
 * Cấu hình AI tóm tắt sức khỏe khách hàng (`/system-settings/ai`). Giới hạn là bản sao của `ai-setting-fields.ts`
 * ở backend. API key chỉ ghi: response chỉ có cờ `apiKeyConfigured`.
 */
export const AI_API_KEY_MAX_LENGTH = 500
export const AI_MODEL_MAX_LENGTH = 100
export const AI_MIN_TIMEOUT_MS = 1000
export const AI_MAX_TIMEOUT_MS = 120_000

/** Giá trị đọc ra: nới lỏng để giá trị sai luật trong DB không làm vỡ màn hình, form báo lỗi đúng ô để sửa. */
const stored = z.union([z.string(), z.number(), z.boolean()]).nullable()

export const aiSettingsSchema = z.object({
  summary: z.object({
    enabled: stored,
    baseUrl: stored,
    model: stored,
    apiKeyConfigured: z.boolean(),
    timeoutMs: stored,
  }),
})
export type AiSettings = z.infer<typeof aiSettingsSchema>

/** Luật từng trường, giống DTO PATCH của backend. */
export const aiFieldRules = {
  enabled: z.boolean({ error: 'Chọn bật hoặc tắt' }),
  baseUrl: z.string({ error: 'Nhập URL API' }).trim().refine(isHttpsUrl, 'Nhập URL bắt đầu bằng https://'),
  model: z
    .string({ error: 'Nhập tên model' })
    .trim()
    .min(1, 'Nhập tên model')
    .max(AI_MODEL_MAX_LENGTH, `Tên model tối đa ${AI_MODEL_MAX_LENGTH} ký tự`),
  /** Cho phép rỗng: trên form, ô key rỗng nghĩa là giữ nguyên key đang có. */
  apiKey: z.string().trim().max(AI_API_KEY_MAX_LENGTH, `API key tối đa ${AI_API_KEY_MAX_LENGTH} ký tự`),
  timeoutMs: z
    .number({ error: 'Nhập số mili giây nguyên' })
    .int('Nhập số mili giây nguyên')
    .min(AI_MIN_TIMEOUT_MS, `Tối thiểu ${AI_MIN_TIMEOUT_MS} ms`)
    .max(AI_MAX_TIMEOUT_MS, `Tối đa ${AI_MAX_TIMEOUT_MS} ms`),
}

/** Body PATCH: gửi trường nào cập nhật trường đó, không nhận `null`. */
export const updateAiSettingsSchema = z.strictObject({
  summary: z
    .strictObject({
      enabled: aiFieldRules.enabled.optional(),
      baseUrl: aiFieldRules.baseUrl.optional(),
      model: aiFieldRules.model.optional(),
      apiKey: aiFieldRules.apiKey.min(1, 'Nhập API key').optional(),
      timeoutMs: aiFieldRules.timeoutMs.optional(),
    })
    .optional(),
})
export type UpdateAiSettingsInput = z.infer<typeof updateAiSettingsSchema>
