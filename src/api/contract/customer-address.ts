import { z } from 'zod'
import { idSchema } from './common'
import { provinceInputSchema } from './customer'

/** Địa chỉ nhận hàng của khách (tab KiotViet "Địa chỉ nhận hàng"). */
export const customerAddressSchema = z.object({
  id: idSchema,
  customerId: idSchema,
  label: z.string(),
  receiverName: z.string(),
  phone: z.string(),
  address: z.string(),
  province: z.string(),
  ward: z.string(),
  createdAt: z.string(),
})
export type CustomerAddress = z.infer<typeof customerAddressSchema>

const text = (max: number) => z.string().trim().max(max, `Tối đa ${max} ký tự`)
export const createCustomerAddressSchema = z.object({
  label: text(100),
  receiverName: text(100),
  phone: text(20),
  address: z.string().trim().min(1, 'Thiếu địa chỉ nhận').max(300, 'Tối đa 300 ký tự'),
  province: provinceInputSchema,
  ward: text(100),
})
export type CreateCustomerAddressInput = z.infer<typeof createCustomerAddressSchema>
