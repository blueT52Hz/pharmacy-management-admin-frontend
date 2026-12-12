import { describe, expect, it } from 'vitest'
import { ocrSettingsSchema, updateOcrSettingsSchema } from '@/api/contract'
import { buildOcrSettingsPatch } from './build-ocr-settings-patch'
import { ocrSettingsFormSchema, toOcrFormValues } from './ocr-settings-form-schema'

const baseUrl = 'https://openrouter.ai/api/v1'
/** Response của BE cũ: chưa có `extraction.maxTokens`. */
const oldResponse = {
  engine: 'vision',
  vision: { apiKeyConfigured: true, timeoutSeconds: 60, pricePer1000Usd: 1.5, freeImagesPerMonth: 1000 },
  visionQuota: { month: '2026-12', freeLimit: 1000, usedImages: 0, remainingFree: 1000 },
  extraction: { provider: 'openrouter', model: 'model', baseUrl, apiKeyConfigured: true, timeoutSeconds: 180 },
  sectionSplit: { enabled: false, minFound: 3 },
  image: { maxSide: 2400, quality: 85 },
  upload: { maxImages: 20, maxImageMb: 5, maxDocumentMb: 20, maxPdfPages: 30, maxImportLeaflets: 20, maxImportMb: 100 },
  feedback: { minorEditThreshold: 0.9 },
}

describe('số token tối đa khi trích trường', () => {
  it('hiện 16000 và không gửi trường này khi BE cũ không trả', () => {
    const loaded = ocrSettingsSchema.parse(oldResponse)
    const values = toOcrFormValues(loaded)
    expect(values.extraction.maxTokens).toBe('16000')
    expect(buildOcrSettingsPatch(loaded, ocrSettingsFormSchema(baseUrl).parse(values))).toEqual({})
  })

  it.each(['4000', '64000'])('nhận %s và chỉ gửi trường thay đổi', (value) => {
    const loaded = ocrSettingsSchema.parse({
      ...oldResponse,
      extraction: { ...oldResponse.extraction, maxTokens: 32000 },
    })
    const values = toOcrFormValues(loaded)
    expect(values.extraction.maxTokens).toBe('32000')
    values.extraction.maxTokens = value
    const patch = buildOcrSettingsPatch(loaded, ocrSettingsFormSchema(baseUrl).parse(values))
    expect(updateOcrSettingsSchema.parse(patch)).toEqual({ extraction: { maxTokens: Number(value) } })
  })

  it.each(['3999', '64001', '16000.5', '', 'abc'])('từ chối %j', (value) => {
    const values = toOcrFormValues(ocrSettingsSchema.parse(oldResponse))
    values.extraction.maxTokens = value
    const result = ocrSettingsFormSchema(baseUrl).safeParse(values)
    expect(result.error?.issues.map((issue) => issue.path.join('.'))).toEqual(['extraction.maxTokens'])
  })
})
