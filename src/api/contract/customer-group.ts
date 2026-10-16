import { z } from 'zod'
import { idSchema } from './common'

/** Nhóm khách hàng — chỉ để phân loại/lọc (không giảm giá theo nhóm). */
export const customerGroupSchema = z.object({ id: idSchema, name: z.string().min(1), note: z.string() })
export type CustomerGroup = z.infer<typeof customerGroupSchema>

export const createCustomerGroupSchema = z.object({
  name: z.string().trim().min(1, 'Thiếu tên nhóm').max(100, 'Tối đa 100 ký tự'),
  note: z.string().trim().max(500, 'Tối đa 500 ký tự'),
})
export type CreateCustomerGroupInput = z.infer<typeof createCustomerGroupSchema>
