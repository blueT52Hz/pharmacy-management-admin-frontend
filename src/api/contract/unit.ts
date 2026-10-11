import { z } from 'zod'
import { idSchema } from './common'

export const unitSchema = z.object({
  id: idSchema,
  name: z.string().min(1, 'Thiếu tên đơn vị'),
})
export type Unit = z.infer<typeof unitSchema>
