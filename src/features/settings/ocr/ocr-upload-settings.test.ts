import { describe, expect, it } from 'vitest'
import { ocrSettingsSchema, updateOcrSettingsSchema } from '@/api/contract'
import { buildOcrSettingsPatch } from './build-ocr-settings-patch'
import { ocrSettingsFormSchema, toOcrFormValues } from './ocr-settings-form-schema'

const baseUrl = 'https://openrouter.ai/api/v1'
const settings = {
  engine: 'vision',
  vision: { apiKeyConfigured: true, timeoutSeconds: 60, pricePer1000Usd: 1.5, freeImagesPerMonth: 1000 },
  visionQuota: { month: '2026-12', freeLimit: 1000, usedImages: 0, remainingFree: 1000 },
  extraction: { provider: 'openrouter', model: 'model', baseUrl, apiKeyConfigured: true, timeoutSeconds: 180, maxTokens: 16000 },
  sectionSplit: { enabled: false, minFound: 3 },
  image: { maxSide: 2400, quality: 85 },
  upload: { maxImages: 20, maxImageMb: 5, maxDocumentMb: 20, maxPdfPages: 30, maxImportLeaflets: 20, maxImportMb: 100 },
  feedback: { minorEditThreshold: 0.9 },
}

describe('cấu hình giới hạn tải ảnh OCR', () => {
  it('đọc giá trị đang lưu và chỉ gửi trường thay đổi', () => {
    const loaded = ocrSettingsSchema.parse(settings)
    const values = toOcrFormValues(loaded)
    expect(values.upload).toEqual({ maxImages: '20', maxImageMb: '5', maxDocumentMb: '20', maxPdfPages: '30', maxImportLeaflets: '20', maxImportMb: '100' })
    values.upload.maxImageMb = '8'
    const patch = buildOcrSettingsPatch(loaded, ocrSettingsFormSchema(baseUrl).parse(values))
    expect(updateOcrSettingsSchema.parse(patch)).toEqual({ upload: { maxImageMb: 8 } })
  })

  it.each(['0', '-1', '1.5', '', 'abc'])('từ chối giá trị %j cho cả hai ô', (value) => {
    const values = { ...toOcrFormValues(settings), upload: { maxImages: value, maxImageMb: value, maxDocumentMb: '20', maxPdfPages: '30', maxImportLeaflets: '20', maxImportMb: '100' } }
    const result = ocrSettingsFormSchema(baseUrl).safeParse(values)
    expect(result.error?.issues.map((issue) => issue.path.join('.'))).toEqual(['upload.maxImages', 'upload.maxImageMb'])
  })

  it('kiểm giới hạn trên của bộ đọc multipart và phép đổi MiB sang byte', () => {
    const patch = (maxImages: number, maxImageMb: number) => updateOcrSettingsSchema.safeParse({ upload: { maxImages, maxImageMb } })
    expect(patch(1_000, 8_589_934_591).success).toBe(true)
    expect(patch(1_001, 5).success).toBe(false)
    expect(patch(20, 8_589_934_592).success).toBe(false)
  })
})
