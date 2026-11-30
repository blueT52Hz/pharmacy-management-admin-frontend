import { z } from 'zod'

/**
 * Cấu hình liên thông CSDL Dược (`/system-settings/dqg`). Giới hạn là bản sao của `dqg-setting-fields.ts` ở backend.
 * Khoá bí mật `DQG_SECRET_KEY` nằm trong env của server: chỉ có cờ `secretKeyConfigured`, không sửa được.
 */
export const DQG_SOURCE_URL_MAX_LENGTH = 500
export const DQG_SYNC_CONCURRENCY_MIN = 1
export const DQG_SYNC_CONCURRENCY_MAX = 10
export const DQG_SYNC_RPS_MIN = 1
export const DQG_SYNC_RPS_MAX = 50
export const DQG_SYNC_RETENTION_DAYS_MIN = 7
export const DQG_SYNC_RETENTION_DAYS_MAX = 365
export const DQG_SYNC_RETENTION_DAYS_DEFAULT = 30

/** Giá trị đọc ra: nới lỏng để giá trị sai luật trong DB không làm vỡ màn hình, form báo lỗi đúng ô để sửa. */
const stored = z.union([z.string(), z.number()]).nullable()

export const dqgSettingsSchema = z.object({
  sourceUrl: stored,
  syncConcurrency: stored,
  syncRps: stored,
  /** Số ngày giữ danh sách chi tiết của mỗi đợt đồng bộ (7–365, mặc định 30). */
  syncHistoryRetentionDays: stored.nullish().transform((v) => v ?? null),
  /** Lịch tự động đồng bộ thuốc: chỉ đọc (tạm khoá), thiếu thì coi là tắt. */
  syncCronEnabled: z
    .boolean()
    .nullish()
    .transform((v) => v ?? false),
  secretKeyConfigured: z.boolean(),
})
export type DqgSettings = z.infer<typeof dqgSettingsSchema>

const isHttpUrl = (value: string) => {
  if (/\s/.test(value)) return false
  try {
    return /^https?:$/.test(new URL(value).protocol)
  } catch {
    return false
  }
}

/** Luật từng trường, giống DTO PATCH của backend. */
export const dqgFieldRules = {
  sourceUrl: z
    .string({ error: 'Nhập URL API' })
    .trim()
    .max(DQG_SOURCE_URL_MAX_LENGTH, `URL tối đa ${DQG_SOURCE_URL_MAX_LENGTH} ký tự`)
    .refine(isHttpUrl, 'Nhập URL bắt đầu bằng http:// hoặc https://'),
  syncConcurrency: z
    .number({ error: 'Nhập số nguyên' })
    .int('Nhập số nguyên')
    .min(DQG_SYNC_CONCURRENCY_MIN, `Từ ${DQG_SYNC_CONCURRENCY_MIN} đến ${DQG_SYNC_CONCURRENCY_MAX}`)
    .max(DQG_SYNC_CONCURRENCY_MAX, `Từ ${DQG_SYNC_CONCURRENCY_MIN} đến ${DQG_SYNC_CONCURRENCY_MAX}`),
  syncRps: z
    .number({ error: 'Nhập số' })
    .min(DQG_SYNC_RPS_MIN, `Từ ${DQG_SYNC_RPS_MIN} đến ${DQG_SYNC_RPS_MAX}`)
    .max(DQG_SYNC_RPS_MAX, `Từ ${DQG_SYNC_RPS_MIN} đến ${DQG_SYNC_RPS_MAX}`),
  syncHistoryRetentionDays: z
    .number({ error: 'Nhập số nguyên' })
    .int('Nhập số nguyên')
    .min(DQG_SYNC_RETENTION_DAYS_MIN, `Từ ${DQG_SYNC_RETENTION_DAYS_MIN} đến ${DQG_SYNC_RETENTION_DAYS_MAX}`)
    .max(DQG_SYNC_RETENTION_DAYS_MAX, `Từ ${DQG_SYNC_RETENTION_DAYS_MIN} đến ${DQG_SYNC_RETENTION_DAYS_MAX}`),
}

/** Body PATCH: gửi trường nào cập nhật trường đó, không nhận `null`. */
export const updateDqgSettingsSchema = z.strictObject({
  sourceUrl: dqgFieldRules.sourceUrl.optional(),
  syncConcurrency: dqgFieldRules.syncConcurrency.optional(),
  syncRps: dqgFieldRules.syncRps.optional(),
  syncHistoryRetentionDays: dqgFieldRules.syncHistoryRetentionDays.optional(),
})
export type UpdateDqgSettingsInput = z.infer<typeof updateDqgSettingsSchema>
