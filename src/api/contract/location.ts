import { z } from 'zod'
import { idSchema } from './common'

/** Vị trí (kệ/tủ) dùng chung toàn chuỗi; một hàng có nhiều vị trí (Spec A2 §2). */
export const locationSchema = z.object({
  id: idSchema,
  name: z.string().trim().min(1, 'Thiếu tên vị trí').max(100, 'Tên vị trí tối đa 100 ký tự'),
})
export type ShelfLocation = z.infer<typeof locationSchema>

export const createLocationSchema = locationSchema.omit({ id: true })
export type CreateShelfLocationInput = z.infer<typeof createLocationSchema>
