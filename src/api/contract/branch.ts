import { z } from 'zod'
import { idSchema } from './common'

export const branchSchema = z.object({
  id: idSchema,
  code: z.string().min(1, 'Thiếu mã chi nhánh'),
  name: z.string().min(1, 'Thiếu tên chi nhánh'),
  address: z.string().optional(),
  phone: z.string().optional(),
  isActive: z.boolean(),
})
export type Branch = z.infer<typeof branchSchema>
