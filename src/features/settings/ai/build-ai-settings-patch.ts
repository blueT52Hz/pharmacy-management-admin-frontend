import type { AiSettings, UpdateAiSettingsInput } from '@/api/contract'
import type { AiSettingsFormOutput } from './ai-settings-form-schema'

/**
 * Body PATCH chỉ gồm trường đã đổi; không đổi gì thì trả `{}`. Ô key rỗng = giữ nguyên key (không gửi), có nội dung
 * = thay. Giá trị đã qua schema form (cùng luật với `updateAiSettingsSchema`).
 */
export function buildAiSettingsPatch(loaded: AiSettings, values: AiSettingsFormOutput): UpdateAiSettingsInput {
  const saved = loaded.summary as Record<string, unknown>
  const entries = Object.entries(values.summary).filter(([key, value]) =>
    key === 'apiKey' ? value !== '' : value !== saved[key]
  )
  return entries.length ? ({ summary: Object.fromEntries(entries) } as UpdateAiSettingsInput) : {}
}
