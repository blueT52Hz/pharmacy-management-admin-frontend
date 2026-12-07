import { z } from 'zod'

/** Kết quả nhập text HDSD hàng loạt (BE `POST /drug-leaflet-version/import-text`, khớp `leaflet-text-import-types.ts`). */

export const leafletTextImportStatusSchema = z.enum([
  'CREATED', 'UNCHANGED', 'NOT_FOUND', 'AMBIGUOUS', 'INVALID', 'DUPLICATE_IN_FILE', 'SKIPPED', 'FAILED',
])
export type LeafletTextImportStatus = z.infer<typeof leafletTextImportStatusSchema>

export const leafletTextImportItemSchema = z.object({
  /** `<file>#dòng N` (CSV) hoặc `<zip>/<đường dẫn>.txt` (ZIP). */
  source: z.string(),
  registrationNumber: z.string(),
  name: z.string().nullable(),
  /** Khi chạy thử, CREATED nghĩa là "sẽ tạo". */
  status: leafletTextImportStatusSchema,
  drugId: z.string().nullable(),
  drugCode: z.string().nullable(),
  versionId: z.string().nullable(),
  message: z.string().nullable(),
})
export type LeafletTextImportItem = z.infer<typeof leafletTextImportItemSchema>

export const leafletTextImportResultSchema = z.object({
  dryRun: z.boolean(),
  total: z.number().int(),
  created: z.number().int(),
  unchanged: z.number().int(),
  notFound: z.number().int(),
  ambiguous: z.number().int(),
  invalid: z.number().int(),
  duplicate: z.number().int(),
  skipped: z.number().int(),
  failed: z.number().int(),
  items: z.array(leafletTextImportItemSchema),
})
export type LeafletTextImportResult = z.infer<typeof leafletTextImportResultSchema>
