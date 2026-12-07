import { z } from 'zod'
import { leafletErrorTagSchema, leafletFileKindSchema, leafletFileSchema, leafletMethodSchema } from './drug-leaflet'

/** Version tờ HDSD của thuốc (BE `drug-leaflet-version`, khớp `leaflet-version.response.ts`). */

export const leafletVersionSummarySchema = z.object({
  id: z.string(),
  drugId: z.string(),
  /** Số lớn nhất là bản đang dùng. */
  version: z.number().int(),
  fileKind: leafletFileKindSchema,
  method: leafletMethodSchema.nullable(),
  /** Null với version nhập từ file (chưa qua duyệt từng thuốc). */
  rating: z.number().int().nullable(),
  errorTags: z.array(leafletErrorTagSchema),
  textMetrics: z.object({ cer: z.number(), wer: z.number(), similarity: z.number() }).nullable(),
  /** Nguồn nhập text hàng loạt (`<file>#dòng N` hoặc `<zip>/<tên>.txt`); null nếu duyệt qua bản nháp. */
  importSource: z.string().nullable(),
  approvedBy: z.object({ id: z.string(), name: z.string() }),
  /** ISO 8601 */
  approvedAt: z.string(),
  attachedAt: z.string(),
})
export type LeafletVersionSummary = z.infer<typeof leafletVersionSummarySchema>

export const leafletVersionDetailSchema = leafletVersionSummarySchema.extend({
  isLatest: z.boolean(),
  files: z.array(leafletFileSchema),
  engine: z.string().nullable(),
  rawText: z.string(),
  approvedText: z.string(),
  note: z.string().nullable(),
})
export type LeafletVersionDetail = z.infer<typeof leafletVersionDetailSchema>
