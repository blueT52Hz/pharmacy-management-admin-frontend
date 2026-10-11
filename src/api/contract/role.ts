import { z } from 'zod'
import { idSchema } from './common'
import { permissionCodeSchema } from './permission'

/** "duoc si ca 2" → "DUOC_SI_CA_2". Server chuẩn hoá lại, không tin client. */
export const normalizeRoleName = (raw: string) =>
  raw.trim().toUpperCase().replace(/\s+/g, '_')

export const roleSchema = z.object({
  id: idSchema,
  name: z.string().min(1),
  description: z.string(),
  permissions: z.array(permissionCodeSchema),
  /** Chỉ SUPER_ADMIN: không xoá, không đổi tên, không sửa quyền. */
  isSystem: z.boolean(),
  userCount: z.number().int().nonnegative(),
  createdAt: z.string(),
})
export type Role = z.infer<typeof roleSchema>

export const roleUpsertSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Tên vai trò tối thiểu 2 ký tự')
    .max(40, 'Tên vai trò tối đa 40 ký tự')
    .regex(/^[A-Za-z0-9_ ]+$/, 'Chỉ dùng chữ không dấu, số, khoảng trắng hoặc _'),
  description: z.string().max(200, 'Mô tả tối đa 200 ký tự'),
  permissions: z.array(permissionCodeSchema).min(1, 'Chọn ít nhất 1 quyền'),
})
export type RoleUpsertInput = z.infer<typeof roleUpsertSchema>
