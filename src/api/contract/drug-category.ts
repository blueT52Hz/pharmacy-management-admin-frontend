import { z } from 'zod'
import { idSchema } from './common'

export const drugCategorySchema = z.object({
  id: idSchema,
  name: z.string().min(1, 'Thiếu tên nhóm thuốc'),
  parentId: idSchema.nullable(),
})
export type DrugCategory = z.infer<typeof drugCategorySchema>

export const createDrugCategorySchema = drugCategorySchema.omit({ id: true })
export type CreateDrugCategoryInput = z.infer<typeof createDrugCategorySchema>

/** Response GET /drug-categories: productCount cộng dồn nhóm con, chỉ đếm hàng đang KD. */
export const drugCategoryWithCountSchema = drugCategorySchema.extend({
  productCount: z.number().int().nonnegative(),
})
export type DrugCategoryWithCount = z.infer<typeof drugCategoryWithCountSchema>
