import { z } from 'zod'
import { idSchema } from './common'

export const supplierSchema = z.object({
  id: idSchema,
  code: z.string().min(1, 'Thiếu mã nhà cung cấp'),
  name: z.string().min(1, 'Thiếu tên nhà cung cấp'),
  taxCode: z.string().min(1, 'Thiếu mã số thuế'),
  phone: z.string().min(1, 'Thiếu số điện thoại'),
  address: z.string().min(1, 'Thiếu địa chỉ'),
  contactPerson: z.string().min(1, 'Thiếu người liên hệ'),
  isActive: z.boolean(),
})
export type Supplier = z.infer<typeof supplierSchema>

export const createSupplierSchema = supplierSchema.omit({
  id: true,
  isActive: true,
})
export type CreateSupplierInput = z.infer<typeof createSupplierSchema>
