import { z } from 'zod'

/**
 * Hợp đồng bản nháp tờ HDSD (BE `drug-leaflet-draft`, chỉ có ở chế độ BE thật).
 * Hình dạng khớp `drug-leaflet-draft.response.ts`, `leaflet-review.request.ts`, `manual-drug.request.ts`,
 * `ocr-field-mapping.ts` của BE.
 */

export const DRUG_LEAFLET_STATUSES = ['PROCESSING', 'READY', 'APPROVED', 'FAILED'] as const
export const drugLeafletStatusSchema = z.enum(DRUG_LEAFLET_STATUSES)
export type DrugLeafletStatus = z.infer<typeof drugLeafletStatusSchema>

/** `TEXT`: không có file, người dùng dán text có sẵn (không qua OCR). */
export const leafletFileKindSchema = z.enum(['IMAGES', 'PDF', 'DOCX', 'TEXT'])
export type LeafletFileKind = z.infer<typeof leafletFileKindSchema>

export const leafletMethodSchema = z.enum(['IMAGE_OCR', 'PDF_TEXT', 'PDF_OCR', 'PDF_MIXED', 'DOCX_TEXT', 'PASTED_TEXT', 'IMPORTED_TEXT'])
export type LeafletMethod = z.infer<typeof leafletMethodSchema>
export const LEAFLET_METHOD_LABELS: Record<LeafletMethod, string> = {
  IMAGE_OCR: 'Đọc chữ từ ảnh',
  PDF_TEXT: 'Lấy chữ từ PDF',
  PDF_OCR: 'Đọc chữ từ PDF scan',
  PDF_MIXED: 'PDF: vừa lấy chữ vừa đọc trang scan',
  DOCX_TEXT: 'Lấy chữ từ DOCX',
  PASTED_TEXT: 'Dán text',
  IMPORTED_TEXT: 'Nhập text hàng loạt',
}

export const LEAFLET_ERROR_TAGS = [
  'MISSING_DIACRITICS', 'WRONG_NUMBERS', 'WRONG_READING_ORDER', 'MISSING_CONTENT', 'EXTRA_CONTENT', 'OTHER',
] as const
export const leafletErrorTagSchema = z.enum(LEAFLET_ERROR_TAGS)
export type LeafletErrorTag = z.infer<typeof leafletErrorTagSchema>
export const LEAFLET_ERROR_TAG_LABELS: Record<LeafletErrorTag, string> = {
  MISSING_DIACRITICS: 'Mất dấu',
  WRONG_NUMBERS: 'Sai số liệu',
  WRONG_READING_ORDER: 'Sai thứ tự đọc / cột',
  MISSING_CONTENT: 'Thiếu đoạn',
  EXTRA_CONTENT: 'Thừa nội dung',
  OTHER: 'Khác',
}
export const LEAFLET_NOTE_MAX_LENGTH = 2_000
export const LEAFLET_TEXT_MAX_LENGTH = 200_000

export const BYTES_PER_MIB = 1024 * 1024
const positiveInteger = z.number({ error: 'Nhập số nguyên' }).int('Nhập số nguyên').positive('Phải lớn hơn 0')
export const leafletUploadLimitsSchema = z.object({
  maxImages: positiveInteger.max(1_000, 'Tối đa 1000 ảnh'),
  maxImageMb: positiveInteger.max(Math.floor(Number.MAX_SAFE_INTEGER / BYTES_PER_MIB), 'Dung lượng quá lớn'),
  maxDocumentMb: positiveInteger.max(100, 'Tối đa 100 MiB'),
  maxPdfPages: positiveInteger.max(500, 'Tối đa 500 trang'),
  maxImportLeaflets: positiveInteger.max(50, 'Tối đa 50 thuốc'),
  maxImportMb: positiveInteger.max(100, 'Tối đa 100 MiB'),
})
export type LeafletUploadLimits = z.infer<typeof leafletUploadLimitsSchema>

const userRefSchema = z.object({ id: z.string(), name: z.string() })

export const leafletFileSchema = z.object({ index: z.number().int(), name: z.string(), contentType: z.string() })
export type LeafletFile = z.infer<typeof leafletFileSchema>

export const drugLeafletDraftSummarySchema = z.object({
  id: z.string(),
  status: drugLeafletStatusSchema,
  error: z.string().nullable(),
  fileKind: leafletFileKindSchema,
  /** 0 với tài liệu PDF/DOCX. */
  imageCount: z.number().int(),
  /** Rỗng với bản nháp cũ chưa chép file gốc. */
  files: z.array(leafletFileSchema).default([]),
  /** ISO 8601 */
  createdAt: z.string(),
  createdBy: userRefSchema,
  /** Tên thư mục/file nguồn khi nhập hàng loạt; null với bản nháp tải lẻ (thiếu ở dữ liệu cũ thì coi là null). */
  sourceName: z.string().nullable().default(null),
  /** READY nhưng không đọc được chữ nào (vd DOCX chỉ chứa ảnh). */
  textEmpty: z.boolean().default(false),
})
export type DrugLeafletDraftSummary = z.infer<typeof drugLeafletDraftSummarySchema>

const nullableText = z.string().nullable()

/** Các trường thuốc điền từ tờ HDSD (tên cột trên `Drug` của BE). */
export const leafletDrugFieldsSchema = z.object({
  registrationNumber: nullableText,
  name: nullableText,
  ingredients: nullableText,
  strength: nullableText,
  dosageFormText: nullableText,
  packagingSpec: nullableText,
  indications: nullableText,
  contraindications: nullableText,
  dosage: nullableText,
  sideEffects: nullableText,
  warnings: nullableText,
  storage: nullableText,
  manufacturerName: nullableText,
  interactions: nullableText,
  pregnancyLactation: nullableText,
  overdose: nullableText,
  shelfLife: nullableText,
})
export type LeafletDrugFields = z.infer<typeof leafletDrugFieldsSchema>

export const drugLeafletDraftDetailSchema = drugLeafletDraftSummarySchema.extend({
  method: leafletMethodSchema.nullable(),
  engine: nullableText,
  /** Bản raw của máy, không đổi. */
  rawText: nullableText,
  /** Bản đang sửa. */
  editedText: nullableText,
  /** Gửi kèm khi lưu text hoặc duyệt; đã đổi thì BE trả 1632. */
  revision: z.number().int(),
  /** Thuốc đích khi tải tờ HDSD cho thuốc đã có (hoặc sửa lại một version). */
  targetDrug: z
    .object({ id: z.string(), name: z.string(), registrationNumber: nullableText, source: z.enum(['DQG', 'MANUAL']) })
    .nullable(),
  latestApproval: z
    .object({ versionId: z.string(), approvedAt: z.string(), approvedBy: userRefSchema, rating: z.number().int() })
    .nullable(),
  /** Trạng thái trích field từ bản đã duyệt. */
  fieldStatus: z.enum(['PENDING', 'DONE', 'FAILED']).nullable(),
  fieldError: nullableText,
  /** Chỉ có khi `status = APPROVED` và `fieldStatus = DONE`. */
  form: z
    .object({
      drug: leafletDrugFieldsSchema,
      /** Enum `DosageForm` của BE (`TABLET`...), đoán từ dạng bào chế nguyên văn; null nếu không đoán được. */
      dosageForm: z.string().nullable(),
      /** 16 giá trị gốc của OCR theo khoá OCR (`so_dang_ky`...). */
      raw: z.record(z.string(), z.string()),
    })
    .nullable()
    .default(null),
})
export type DrugLeafletDraftDetail = z.infer<typeof drugLeafletDraftDetailSchema>

/** Kết quả `POST /drug-leaflet-draft/import`: mỗi thuốc/mục trong lô một dòng. */
export const leafletImportItemSchema = z.object({
  /** Đường dẫn thư mục (ảnh) hoặc đường dẫn file trong ZIP / tên file. */
  source: z.string(),
  kind: z.enum(['IMAGES', 'PDF', 'DOCX']).nullable(),
  imageCount: z.number().int(),
  status: z.enum(['CREATED', 'FAILED', 'SKIPPED']),
  draftId: z.string().nullable(),
  message: z.string().nullable(),
})
export type LeafletImportItem = z.infer<typeof leafletImportItemSchema>
export const leafletImportResultSchema = z.object({
  total: z.number().int(),
  created: z.number().int(),
  failed: z.number().int(),
  skipped: z.number().int(),
  items: z.array(leafletImportItemSchema),
})
export type LeafletImportResult = z.infer<typeof leafletImportResultSchema>

/** Kết quả `PUT /drug-leaflet-draft/:id/text`: lưu bản đang sửa và so với bản raw. */
export const leafletTextEvaluationSchema = z.object({
  revision: z.number().int(),
  metrics: z.object({
    cer: z.number(),
    wer: z.number(),
    similarity: z.number(),
    rawChars: z.number(),
    approvedChars: z.number(),
  }),
  segments: z.array(z.object({ op: z.enum(['equal', 'insert', 'delete']), text: z.string() })),
})
export type LeafletTextEvaluation = z.infer<typeof leafletTextEvaluationSchema>

export type ApproveLeafletInput = {
  text: string
  revision: number
  rating: number
  errorTags: LeafletErrorTag[]
  note?: string
}

/** Thông tin thuốc tự thêm (MANUAL) gửi lên `POST/PATCH /drug` (`ManualDrugInput` của BE). */
export type ManualDrugInput = {
  registrationNumber: string
  name: string
  ingredients: string
  strength?: string | null
  dosageFormText?: string | null
  packagingSpec?: string | null
  indications?: string | null
  contraindications?: string | null
  dosage?: string | null
  sideEffects?: string | null
  warnings?: string | null
  storage?: string | null
  manufacturerName?: string | null
  interactions?: string | null
  pregnancyLactation?: string | null
  overdose?: string | null
  shelfLife?: string | null
  isPrescription: boolean
  /** 0..6; bỏ trống khi sửa = giữ giá trị cũ. */
  specialControlType?: number
  drugGroup?: string | null
  countryOfOrigin?: string | null
  route?: string | null
}

/** Gửi lại `POST /drug` sau lỗi 1617: ghi đè thuốc tự thêm trùng số đăng ký (BE không nhận cách khác). */
export type DuplicateResolution = {
  type: 'OVERWRITE_MANUAL'
  drugId: string
}

/** Thuốc trùng số đăng ký trong `details` của lỗi: `details.drugs[]` (1616), `details.drug` (1617, kèm `productCount`). */
export const drugBriefSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  strength: z.string().nullish(),
  manufacturerName: z.string().nullish(),
})
export type DrugBrief = z.infer<typeof drugBriefSchema>
export const manualDrugBriefSchema = drugBriefSchema.extend({ productCount: z.number().int() })
export type ManualDrugBrief = z.infer<typeof manualDrugBriefSchema>

/** `details` của lỗi trùng số đăng ký; trả về null nếu không đúng hình. */
export function parseDuplicateDetails(details: unknown): { drugs?: DrugBrief[]; drug?: ManualDrugBrief } | null {
  const parsed = z
    .object({ drugs: z.array(drugBriefSchema).optional(), drug: manualDrugBriefSchema.optional() })
    .safeParse(details)
  return parsed.success ? parsed.data : null
}
