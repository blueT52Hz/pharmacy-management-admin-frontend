import { z } from 'zod'
import { aiFieldRules, type AiSettings } from '@/api/contract'

/** Chỉ nhận chữ số: "0x10", "1e3", "20.000" bị từ chối. */
const WHOLE_TEXT = /^-?\d+$/

/** Ô số giữ chuỗi trong lúc gõ, đổi sang số khi kiểm; chuỗi sai dạng thành `NaN` để luật của trường báo lỗi. */
const numeric = (rule: z.ZodNumber) =>
  z
    .string()
    .transform((v) => (WHOLE_TEXT.test(v.trim()) ? Number(v.trim()) : Number.NaN))
    .pipe(rule)

/**
 * Schema form, luật từng trường lấy từ contract. `loadedBaseUrl` = URL đang lưu: đổi URL thì bắt buộc nhập lại key
 * (backend cũng chặn, để key cũ không bị gửi tới máy chủ khác).
 */
export function aiSettingsFormSchema(loadedBaseUrl: string) {
  return z
    .object({
      summary: z.object({
        enabled: z
          .boolean()
          .nullable()
          .refine((v) => v !== null, 'Chọn bật hoặc tắt'),
        baseUrl: aiFieldRules.baseUrl,
        model: aiFieldRules.model,
        apiKey: aiFieldRules.apiKey,
        timeoutMs: numeric(aiFieldRules.timeoutMs),
      }),
    })
    .superRefine(({ summary }, ctx) => {
      if (summary.baseUrl !== loadedBaseUrl.trim() && !summary.apiKey) {
        ctx.addIssue({
          code: 'custom',
          path: ['summary', 'apiKey'],
          message: 'Đổi URL API thì phải nhập lại API key',
        })
      }
    })
}

export type AiSettingsFormValues = z.input<ReturnType<typeof aiSettingsFormSchema>>
export type AiSettingsFormOutput = z.output<ReturnType<typeof aiSettingsFormSchema>>

const text = (value: AiSettings['summary']['model']) => (value === null ? '' : String(value))

/** Giá trị đang lưu → giá trị form. Giá trị sai luật vẫn đưa vào ô để hiện lỗi; ô key luôn rỗng. */
export function toAiFormValues({ summary }: AiSettings): AiSettingsFormValues {
  return {
    summary: {
      enabled: typeof summary.enabled === 'boolean' ? summary.enabled : null,
      baseUrl: text(summary.baseUrl),
      model: text(summary.model),
      apiKey: '',
      // DB đang lưu chữ (sửa bằng SQL) hiện kèm ngoặc kép để form báo lỗi, không coi là số hợp lệ.
      timeoutMs: typeof summary.timeoutMs === 'string' ? `"${summary.timeoutMs}"` : text(summary.timeoutMs),
    },
  }
}
