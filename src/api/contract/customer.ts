import { z } from 'zod'
import { idSchema } from './common'

export const customerSchema = z.object({
  id: idSchema,
  name: z.string().min(1, 'Thiếu tên khách hàng'),
  // Khách lẻ mua thuốc thông thường không để lại số điện thoại.
  // Nhưng nếu có thì phải duy nhất — nhà thuốc tra khách bằng số này.
  phone: z.string().optional(),
  address: z.string().optional(),
  note: z.string().optional(),
  isActive: z.boolean(),
})
export type Customer = z.infer<typeof customerSchema>

export const createCustomerSchema = customerSchema.omit({
  id: true,
  isActive: true,
})
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>
