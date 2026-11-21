import { z } from 'zod'
import { genderSchema, userStatusSchema, type User } from '@/api/contract'

/**
 * User dạng BE (`GET /user`, `POST /user`, `PATCH /user/:id` — mock cũng trả đúng hình này):
 * vai trò và chi nhánh lồng trong `role` / `branch`, username nằm ở `auth.username`.
 */
export const beUserSchema = z.object({
  id: z.string().min(1),
  fullName: z.string(),
  // Cột nullable ở DB: SUPER_ADMIN seed không có SĐT.
  phoneNumber: z.string().nullish(),
  email: z.string().nullish(),
  address: z.string().nullish(),
  dateOfBirth: z.string().nullish(),
  gender: genderSchema.nullish(),
  status: userStatusSchema,
  createdAt: z.string(),
  updatedAt: z.string().nullish(),
  roleId: z.string().optional(),
  branchId: z.string().nullish(),
  role: z.object({ id: z.string(), code: z.string(), name: z.string(), level: z.number().int() }),
  branch: z.object({ id: z.string(), name: z.string() }).nullish(),
  auth: z.object({ username: z.string() }).nullish(),
})
export type BeUser = z.infer<typeof beUserSchema>

/** Phẳng hoá BeUser thành `User` của FE. */
export function toUser(raw: unknown): User {
  const u = beUserSchema.parse(raw)
  return {
    id: u.id,
    username: u.auth?.username ?? null,
    fullName: u.fullName,
    phoneNumber: u.phoneNumber ?? '',
    email: u.email ?? null,
    address: u.address ?? null,
    // BE trả cột Date dạng ISO datetime — FE dùng `YYYY-MM-DD`.
    dateOfBirth: u.dateOfBirth?.slice(0, 10) ?? null,
    gender: u.gender ?? null,
    status: u.status,
    roleCode: u.role.code,
    roleName: u.role.name,
    roleLevel: u.role.level,
    branchId: u.branch?.id ?? u.branchId ?? null,
    branchName: u.branch?.name ?? null,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt ?? undefined,
  }
}
