import { z } from 'zod'
import { idSchema } from './common'
import { paginatedSchema } from './pagination'

/**
 * Thiết lập giá: hệ thống chỉ có một giá bán là giá chung của từng (hàng, đơn vị) = conversions[].sellPrice.
 */

// BE (K7): giá tối đa 1.000.000.000 (vượt → 400); tối thiểu 1 đồng (0 và âm → 400).
const priceValueSchema = z
  .number()
  .int('Giá phải là số nguyên')
  .min(1, 'Giá tối thiểu là 1 đồng')
  .max(1_000_000_000, 'Giá tối đa 1.000.000.000')

/** Body `PUT /price-book/general-price`. */
export const setGeneralPriceSchema = z.object({
  drugId: idSchema,
  unitId: idSchema,
  price: priceValueSchema,
})
export type SetGeneralPriceRequest = z.infer<typeof setGeneralPriceSchema>

/** Một dòng trang Thiết lập giá = một (hàng, đơn vị). */
export const priceRowSchema = z.object({
  drugId: idSchema,
  unitId: idSchema,
  code: z.string(),
  name: z.string(),
  unitName: z.string(),
  factor: z.number().int().positive(),
  generalPrice: z.number().nonnegative(),
})
export type PriceRow = z.infer<typeof priceRowSchema>

export const groupedPriceRowSchema = z.object({
  drugId: idSchema,
  code: z.string(),
  name: z.string(),
  units: z.array(priceRowSchema).min(1),
})
export type GroupedPriceRow = z.infer<typeof groupedPriceRowSchema>
export const groupedPriceRowPageSchema = paginatedSchema(groupedPriceRowSchema)
export const priceRowPageSchema = paginatedSchema(priceRowSchema)
