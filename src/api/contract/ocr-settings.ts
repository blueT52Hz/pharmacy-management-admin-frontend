import { z } from 'zod'
import { leafletUploadLimitsSchema } from './drug-leaflet'
import { isHttpsUrl } from './ocr-base-url'

/**
 * Cấu hình OCR (`/system-settings/ocr`). Danh sách và giới hạn là bản sao của `ocr-setting-fields.ts` ở backend.
 * Engine: image OCR production chỉ có Google Vision, thêm 'local' khi image có cài OCR local.
 */
export const OCR_ENGINES = ['vision'] as const
export const OCR_EXTRACTION_PROVIDERS = ['openrouter'] as const
export const OCR_ENGINE_LABELS: Record<(typeof OCR_ENGINES)[number], string> = { vision: 'Google Cloud Vision' }
export const OCR_EXTRACTION_PROVIDER_LABELS: Record<(typeof OCR_EXTRACTION_PROVIDERS)[number], string> = {
  openrouter: 'OpenRouter',
}
export const OCR_API_KEY_MAX_LENGTH = 500
export const OCR_MODEL_MAX_LENGTH = 100
export const OCR_MIN_TIMEOUT_SECONDS = 5
export const OCR_MAX_TIMEOUT_SECONDS = 3600
export const OCR_MAX_IMAGE_SIDE = 16383
export const OCR_MIN_EXTRACTION_MAX_TOKENS = 4000
export const OCR_MAX_EXTRACTION_MAX_TOKENS = 64000
export const OCR_DEFAULT_EXTRACTION_MAX_TOKENS = 16000

/** Giá trị đọc ra: nới lỏng để giá trị sai luật trong DB không làm vỡ màn hình, form báo lỗi đúng ô để sửa. */
const stored = z.union([z.string(), z.number(), z.boolean()]).nullable()

export const ocrSettingsSchema = z.object({
  engine: stored,
  vision: z.object({
    apiKeyConfigured: z.boolean(),
    timeoutSeconds: stored,
    pricePer1000Usd: stored,
    freeImagesPerMonth: stored,
  }),
  visionQuota: z.object({
    month: z.string(),
    freeLimit: z.number(),
    usedImages: z.number(),
    remainingFree: z.number(),
  }),
  extraction: z.object({
    provider: stored,
    model: stored,
    baseUrl: stored,
    apiKeyConfigured: z.boolean(),
    timeoutSeconds: stored,
    /** BE cũ chưa trả trường này: hiện mặc định. */
    maxTokens: stored.default(OCR_DEFAULT_EXTRACTION_MAX_TOKENS),
  }),
  sectionSplit: z.object({ enabled: stored, minFound: stored }),
  image: z.object({ maxSide: stored, quality: stored }),
  upload: z.object({
    maxImages: stored,
    maxImageMb: stored,
    maxDocumentMb: stored,
    maxPdfPages: stored,
    maxImportLeaflets: stored,
    maxImportMb: stored,
  }),
  feedback: z.object({ minorEditThreshold: stored }),
})
export type OcrSettings = z.infer<typeof ocrSettingsSchema>

const wholeNumber = z.number({ error: 'Nhập số nguyên' }).int('Nhập số nguyên')
const timeoutSeconds = z
  .number({ error: 'Nhập số giây nguyên' })
  .int('Nhập số giây nguyên')
  .min(OCR_MIN_TIMEOUT_SECONDS, `Tối thiểu ${OCR_MIN_TIMEOUT_SECONDS} giây`)
  .max(OCR_MAX_TIMEOUT_SECONDS, `Tối đa ${OCR_MAX_TIMEOUT_SECONDS} giây`)

/** Luật từng trường, giống DTO PATCH của backend. */
export const ocrFieldRules = {
  engine: z.enum(OCR_ENGINES, { error: 'Chọn engine hợp lệ' }),
  provider: z.enum(OCR_EXTRACTION_PROVIDERS, { error: 'Chọn provider hợp lệ' }),
  /** Cho phép rỗng: trên form, ô key rỗng nghĩa là giữ nguyên key đang có. */
  apiKey: z.string().trim().max(OCR_API_KEY_MAX_LENGTH, `API key tối đa ${OCR_API_KEY_MAX_LENGTH} ký tự`),
  model: z
    .string({ error: 'Nhập tên model' })
    .trim()
    .min(1, 'Nhập tên model')
    .max(OCR_MODEL_MAX_LENGTH, `Tên model tối đa ${OCR_MODEL_MAX_LENGTH} ký tự`),
  baseUrl: z.string({ error: 'Nhập URL API' }).trim().refine(isHttpsUrl, 'Nhập URL bắt đầu bằng https://'),
  timeoutSeconds,
  maxTokens: wholeNumber
    .min(OCR_MIN_EXTRACTION_MAX_TOKENS, `Tối thiểu ${OCR_MIN_EXTRACTION_MAX_TOKENS} token`)
    .max(OCR_MAX_EXTRACTION_MAX_TOKENS, `Tối đa ${OCR_MAX_EXTRACTION_MAX_TOKENS} token`),
  enabled: z.boolean({ error: 'Chọn bật hoặc tắt' }),
  minFound: wholeNumber.min(1, 'Tối thiểu 1'),
  maxSide: wholeNumber.positive('Phải lớn hơn 0').max(OCR_MAX_IMAGE_SIDE, `Tối đa ${OCR_MAX_IMAGE_SIDE}`),
  quality: wholeNumber.min(1, 'Từ 1 đến 100').max(100, 'Từ 1 đến 100'),
  minorEditThreshold: z.number({ error: 'Nhập số' }).min(0, 'Từ 0 đến 1').max(1, 'Từ 0 đến 1'),
  pricePer1000Usd: z
    .number({ error: 'Nhập số' })
    .min(0, 'Không được âm')
    .max(1_000_000, 'Tối đa 1.000.000'),
  freeImagesPerMonth: wholeNumber.min(0, 'Không được âm').max(1_000_000_000, 'Tối đa 1.000.000.000'),
  quotaUsedImages: wholeNumber.min(0, 'Không được âm').max(1_000_000_000, 'Tối đa 1.000.000.000'),
}

const newApiKey = ocrFieldRules.apiKey.min(1, 'Nhập API key')

/** Body PATCH: gửi trường nào cập nhật trường đó, không nhận `null`. */
export const updateOcrSettingsSchema = z.strictObject({
  engine: ocrFieldRules.engine.optional(),
  vision: z
    .strictObject({
      apiKey: newApiKey.optional(),
      timeoutSeconds: ocrFieldRules.timeoutSeconds.optional(),
      pricePer1000Usd: ocrFieldRules.pricePer1000Usd.optional(),
      freeImagesPerMonth: ocrFieldRules.freeImagesPerMonth.optional(),
    })
    .optional(),
  visionQuota: z.strictObject({ usedImages: ocrFieldRules.quotaUsedImages.optional() }).optional(),
  extraction: z
    .strictObject({
      provider: ocrFieldRules.provider.optional(),
      model: ocrFieldRules.model.optional(),
      baseUrl: ocrFieldRules.baseUrl.optional(),
      apiKey: newApiKey.optional(),
      timeoutSeconds: ocrFieldRules.timeoutSeconds.optional(),
      maxTokens: ocrFieldRules.maxTokens.optional(),
    })
    .optional(),
  sectionSplit: z
    .strictObject({ enabled: ocrFieldRules.enabled.optional(), minFound: ocrFieldRules.minFound.optional() })
    .optional(),
  image: z
    .strictObject({ maxSide: ocrFieldRules.maxSide.optional(), quality: ocrFieldRules.quality.optional() })
    .optional(),
  upload: leafletUploadLimitsSchema.partial().optional(),
  feedback: z.strictObject({ minorEditThreshold: ocrFieldRules.minorEditThreshold.optional() }).optional(),
})
export type UpdateOcrSettingsInput = z.infer<typeof updateOcrSettingsSchema>
