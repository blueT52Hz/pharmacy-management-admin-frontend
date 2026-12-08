import type { OcrSettings, UpdateOcrSettingsInput } from '@/api/contract'
import type { OcrSettingsFormOutput } from './ocr-settings-form-schema'

/** Trường của một nhóm khác giá trị đang lưu. Ô key rỗng = giữ nguyên key, có nội dung = thay. */
function changedFields(next: object, current: object): Record<string, unknown> | undefined {
  const saved = current as Record<string, unknown>
  const entries = Object.entries(next).filter(([key, value]) =>
    key === 'apiKey' ? value !== '' : value !== saved[key]
  )
  return entries.length ? Object.fromEntries(entries) : undefined
}

/** Body PATCH chỉ gồm trường đã đổi; không đổi gì thì trả `{}`. */
export function buildOcrSettingsPatch(loaded: OcrSettings, values: OcrSettingsFormOutput): UpdateOcrSettingsInput {
  const patch = {
    engine: values.engine !== loaded.engine ? values.engine : undefined,
    vision: changedFields(values.vision, loaded.vision),
    visionQuota: changedFields(values.visionQuota, loaded.visionQuota),
    extraction: changedFields(values.extraction, loaded.extraction),
    sectionSplit: changedFields(values.sectionSplit, loaded.sectionSplit),
    image: changedFields(values.image, loaded.image),
    upload: changedFields(values.upload, loaded.upload),
    feedback: changedFields(values.feedback, loaded.feedback),
  }
  // Giá trị đã qua schema form (cùng luật với `updateOcrSettingsSchema`).
  return Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== undefined)
  ) as UpdateOcrSettingsInput
}
