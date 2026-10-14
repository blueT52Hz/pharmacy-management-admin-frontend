import { z } from 'zod'
import { idSchema } from './common'

/** Nhóm nhà cung cấp (KiotViet "Nhóm nhà cung cấp"). */
export const supplierGroupSchema = z.object({
  id: idSchema,
  name: z.string().min(1),
  note: z.string(),
})
export type SupplierGroup = z.infer<typeof supplierGroupSchema>

export const createSupplierGroupSchema = z.object({
  name: z.string().trim().min(1, 'Thiếu tên nhóm').max(100, 'Tối đa 100 ký tự'),
  note: z.string().trim().max(500, 'Tối đa 500 ký tự'),
})
export type CreateSupplierGroupInput = z.infer<typeof createSupplierGroupSchema>
