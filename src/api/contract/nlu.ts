import { z } from 'zod'
import { idSchema } from './common'
import { dosageFormSchema } from './drug-enums'

/**
 * NLU trả về FILTER, không trả danh sách thuốc. Frontend áp filter vào
 * endpoint tìm thuốc sẵn có → tồn kho chỉ có một nguồn sự thật, và kết quả
 * luôn đúng tồn thực tại chi nhánh đang chọn.
 */
export const nluFiltersSchema = z.object({
  q: z.string().optional(),
  genericName: z.string().optional(),
  categoryIds: z.array(idSchema).optional(),
  dosageForms: z.array(dosageFormSchema).optional(),
  inStockOnly: z.boolean().optional(),
  prescriptionOnly: z.boolean().optional(),
  maxPrice: z.number().positive().optional(),
})
export type NluFilters = z.infer<typeof nluFiltersSchema>

export const nluSearchResponseSchema = z.object({
  filters: nluFiltersSchema,
  /** Một câu giải thích đã hiểu gì, hiện cho người dùng. */
  interpretation: z.string().min(1),
  confidence: z.number().min(0).max(1),
  /** Các cụm từ đã nhận ra, để hiện chip. */
  matchedTerms: z.array(z.string()),
})
export type NluSearchResponse = z.infer<typeof nluSearchResponseSchema>
