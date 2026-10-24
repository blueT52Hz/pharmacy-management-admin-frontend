import { z } from 'zod'
import { filterKnownPermissionCodes, permissionCodeSchema } from './permission'

/** Vai trò dạng BE (`GET /permission/roles`). Không có `id`: FE dùng `code` làm khoá. */
export const roleSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  description: z.string().nullable(),
  level: z.number().int(),
  permissionCount: z.number().int().nonnegative(),
  /** Vai trò hệ thống không xoá được. */
  isSystem: z.boolean(),
  userCount: z.number().int().nonnegative(),
  createdAt: z.string().optional(),
})
export type Role = z.infer<typeof roleSchema>

/** `GET /permission/roles/:code/permissions`. Mã quyền lạ (BE thêm trước FE) bị lọc bỏ, không fail parse. */
export const rolePermissionsSchema = z.object({
  role: z.object({
    code: z.string(),
    name: z.string(),
    description: z.string().nullable(),
    level: z.number().int(),
  }),
  permissionCodes: z.array(z.string()).transform(filterKnownPermissionCodes),
})
export type RolePermissions = z.infer<typeof rolePermissionsSchema>

export const createRoleSchema = z.object({
  name: z.string().trim().min(2, 'Tên vai trò tối thiểu 2 ký tự').max(150, 'Tên vai trò tối đa 150 ký tự'),
  description: z.string().trim().max(300, 'Mô tả tối đa 300 ký tự').optional(),
  level: z.number().int('Level phải là số nguyên'),
  permissionCodes: z.array(permissionCodeSchema).min(1, 'Chọn ít nhất 1 quyền'),
})
export type CreateRoleInput = z.infer<typeof createRoleSchema>
