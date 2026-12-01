import { z } from 'zod'
import { dqgFieldRules, type DqgSettings, type UpdateDqgSettingsInput } from '@/api/contract'

/** Thông tin đầu trang, dùng chung cho lúc đang tải và lúc đã có dữ liệu. */
export const DQG_PAGE = {
  page: 'dqg',
  title: 'Liên thông CSDL Dược',
  desc: 'Cấu hình kết nối tới CSDL Dược quốc gia. Thay đổi có hiệu lực sau tối đa 30 giây, không cần khởi động lại.',
} as const

const WHOLE_TEXT = /^-?\d+$/
const DECIMAL_TEXT = /^-?(\d+([.,]\d*)?|[.,]\d+)$/

/** Ô số giữ chuỗi trong lúc gõ, đổi sang số khi kiểm; chuỗi sai dạng thành `NaN` để luật của trường báo lỗi. */
const numeric = (rule: z.ZodNumber, pattern: RegExp) =>
  z
    .string()
    .transform((v) => (pattern.test(v.trim()) ? Number(v.trim().replace(',', '.')) : Number.NaN))
    .pipe(rule)

export const dqgSettingsFormSchema = z.object({
  sourceUrl: dqgFieldRules.sourceUrl,
  syncConcurrency: numeric(dqgFieldRules.syncConcurrency, WHOLE_TEXT),
  syncRps: numeric(dqgFieldRules.syncRps, DECIMAL_TEXT),
  syncHistoryRetentionDays: numeric(dqgFieldRules.syncHistoryRetentionDays, WHOLE_TEXT),
})
export type DqgFormValues = {
  sourceUrl: string
  syncConcurrency: string
  syncRps: string
  syncHistoryRetentionDays: string
}
export type DqgFormOutput = z.output<typeof dqgSettingsFormSchema>

export const toDqgFormValues = (s: DqgSettings): DqgFormValues => ({
  sourceUrl: String(s.sourceUrl ?? ''),
  syncConcurrency: String(s.syncConcurrency ?? ''),
  syncRps: String(s.syncRps ?? ''),
  syncHistoryRetentionDays: String(s.syncHistoryRetentionDays ?? 30),
})

export function buildDqgSettingsPatch(loaded: DqgSettings, values: DqgFormOutput): UpdateDqgSettingsInput {
  const patch: UpdateDqgSettingsInput = {}
  if (values.sourceUrl !== loaded.sourceUrl) patch.sourceUrl = values.sourceUrl
  if (values.syncConcurrency !== loaded.syncConcurrency) patch.syncConcurrency = values.syncConcurrency
  if (values.syncRps !== loaded.syncRps) patch.syncRps = values.syncRps
  if (values.syncHistoryRetentionDays !== loaded.syncHistoryRetentionDays) {
    patch.syncHistoryRetentionDays = values.syncHistoryRetentionDays
  }
  return patch
}
