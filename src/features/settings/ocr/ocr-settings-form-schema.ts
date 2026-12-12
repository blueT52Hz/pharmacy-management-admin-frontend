import { z } from 'zod'
import { leafletUploadLimitsSchema, ocrFieldRules, type OcrSettings } from '@/api/contract'

/** Chỉ nhận chữ số: "0x10", "1e3" bị từ chối; ô số nguyên không nhận dấu phân cách ("1,000", "1.000"). */
const WHOLE_TEXT = /^-?\d+$/
/** Ô thập phân nhận cả dấu chấm lẫn dấu phẩy, kể cả lúc đang gõ dở ("0."). */
const DECIMAL_TEXT = /^-?(\d+([.,]\d*)?|[.,]\d+)$/

/** Ô số giữ chuỗi trong lúc gõ, đổi sang số khi kiểm; chuỗi sai dạng thành `NaN` để luật của trường báo lỗi. */
const numeric = (rule: z.ZodNumber, pattern: RegExp = WHOLE_TEXT) =>
  z
    .string()
    .transform((v) => (pattern.test(v.trim()) ? Number(v.trim().replace(',', '.')) : Number.NaN))
    .pipe(rule)

const oneOf = (rule: z.ZodType, message: string) => z.string().refine((v) => rule.safeParse(v).success, message)

/**
 * Schema form, luật từng trường lấy từ contract. `loadedBaseUrl` = URL đang lưu: đổi URL thì bắt buộc nhập lại key
 * (backend cũng chặn, để key cũ không bị gửi tới máy chủ khác).
 */
export function ocrSettingsFormSchema(loadedBaseUrl: string) {
  return z
    .object({
      engine: oneOf(ocrFieldRules.engine, 'Chọn engine hợp lệ'),
      vision: z.object({
        apiKey: ocrFieldRules.apiKey,
        timeoutSeconds: numeric(ocrFieldRules.timeoutSeconds),
        pricePer1000Usd: numeric(ocrFieldRules.pricePer1000Usd, DECIMAL_TEXT),
        freeImagesPerMonth: numeric(ocrFieldRules.freeImagesPerMonth),
      }),
      visionQuota: z.object({ usedImages: numeric(ocrFieldRules.quotaUsedImages) }),
      extraction: z.object({
        provider: oneOf(ocrFieldRules.provider, 'Chọn provider hợp lệ'),
        model: ocrFieldRules.model,
        baseUrl: ocrFieldRules.baseUrl,
        apiKey: ocrFieldRules.apiKey,
        timeoutSeconds: numeric(ocrFieldRules.timeoutSeconds),
        maxTokens: numeric(ocrFieldRules.maxTokens),
      }),
      sectionSplit: z.object({
        enabled: z
          .boolean()
          .nullable()
          .refine((v) => v !== null, 'Chọn bật hoặc tắt'),
        minFound: numeric(ocrFieldRules.minFound),
      }),
      image: z.object({ maxSide: numeric(ocrFieldRules.maxSide), quality: numeric(ocrFieldRules.quality) }),
      upload: z.object({
        maxImages: numeric(leafletUploadLimitsSchema.shape.maxImages),
        maxImageMb: numeric(leafletUploadLimitsSchema.shape.maxImageMb),
        maxDocumentMb: numeric(leafletUploadLimitsSchema.shape.maxDocumentMb),
        maxPdfPages: numeric(leafletUploadLimitsSchema.shape.maxPdfPages),
        maxImportLeaflets: numeric(leafletUploadLimitsSchema.shape.maxImportLeaflets),
        maxImportMb: numeric(leafletUploadLimitsSchema.shape.maxImportMb),
      }),
      feedback: z.object({ minorEditThreshold: numeric(ocrFieldRules.minorEditThreshold, DECIMAL_TEXT) }),
    })
    .superRefine(({ extraction }, ctx) => {
      if (extraction.baseUrl !== loadedBaseUrl.trim() && !extraction.apiKey) {
        ctx.addIssue({
          code: 'custom',
          path: ['extraction', 'apiKey'],
          message: 'Đổi URL API thì phải nhập lại API key',
        })
      }
    })
}

export type OcrSettingsFormValues = z.input<ReturnType<typeof ocrSettingsFormSchema>>
export type OcrSettingsFormOutput = z.output<ReturnType<typeof ocrSettingsFormSchema>>

const text = (value: OcrSettings['engine']) => (value === null ? '' : String(value))
/** Ô số mà DB đang lưu chữ (sửa bằng SQL) hiện kèm ngoặc kép để form báo lỗi, không coi là số hợp lệ. */
const numberText = (value: OcrSettings['engine']) => (typeof value === 'string' ? `"${value}"` : text(value))

/** Giá trị đang lưu → giá trị form. Giá trị sai luật vẫn đưa vào ô để hiện lỗi; ô key luôn rỗng. */
export function toOcrFormValues({
  engine,
  vision,
  visionQuota,
  extraction,
  sectionSplit,
  image,
  upload,
  feedback,
}: OcrSettings): OcrSettingsFormValues {
  return {
    engine: text(engine),
    vision: {
      apiKey: '',
      timeoutSeconds: numberText(vision.timeoutSeconds),
      pricePer1000Usd: numberText(vision.pricePer1000Usd),
      freeImagesPerMonth: numberText(vision.freeImagesPerMonth),
    },
    visionQuota: { usedImages: numberText(visionQuota.usedImages) },
    extraction: {
      provider: text(extraction.provider),
      model: text(extraction.model),
      baseUrl: text(extraction.baseUrl),
      apiKey: '',
      timeoutSeconds: numberText(extraction.timeoutSeconds),
      maxTokens: numberText(extraction.maxTokens),
    },
    sectionSplit: {
      enabled: typeof sectionSplit.enabled === 'boolean' ? sectionSplit.enabled : null,
      minFound: numberText(sectionSplit.minFound),
    },
    image: { maxSide: numberText(image.maxSide), quality: numberText(image.quality) },
    upload: {
      maxImages: numberText(upload.maxImages),
      maxImageMb: numberText(upload.maxImageMb),
      maxDocumentMb: numberText(upload.maxDocumentMb),
      maxPdfPages: numberText(upload.maxPdfPages),
      maxImportLeaflets: numberText(upload.maxImportLeaflets),
      maxImportMb: numberText(upload.maxImportMb),
    },
    feedback: { minorEditThreshold: numberText(feedback.minorEditThreshold) },
  }
}
