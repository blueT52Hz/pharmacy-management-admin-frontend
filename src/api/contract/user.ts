import { z } from 'zod'
import { idSchema } from './common'

export const userStatusSchema = z.enum(['ACTIVE', 'INACTIVE', 'LOCKED'])
export type UserStatus = z.infer<typeof userStatusSchema>

export const genderSchema = z.enum(['MALE', 'FEMALE', 'OTHER'])
export type Gender = z.infer<typeof genderSchema>

export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  ACTIVE: 'Hoạt động',
  INACTIVE: 'Ngừng hoạt động',
  LOCKED: 'Bị khoá',
}

/** User dạng FE (sau `toUser` ở be-user-adapter): 1 vai trò, tối đa 1 chi nhánh. */
export const userSchema = z.object({
  id: idSchema,
  username: z.string().nullable(),
  fullName: z.string().min(1, 'Thiếu họ tên'),
  phoneNumber: z.string(),
  email: z.string().nullable(),
  address: z.string().nullable(),
  dateOfBirth: z.string().nullable(),
  gender: genderSchema.nullable(),
  status: userStatusSchema,
  roleCode: z.string().min(1),
  roleName: z.string(),
  roleLevel: z.number().int(),
  branchId: z.string().nullable(),
  branchName: z.string().nullable(),
  createdAt: z.string(),
  /** Danh sách nhân viên đã xoá: lần sửa cuối = lúc xoá (BE không có cột riêng). */
  updatedAt: z.string().optional(),
})
export type User = z.infer<typeof userSchema>

const phoneSchema = z
  .string()
  .trim()
  .regex(/^(0|\+?84)\d{9}$/, 'Số điện thoại không đúng định dạng')

export const createUserSchema = z.object({
  fullName: z.string().trim().min(1, 'Thiếu họ tên').max(150),
  phoneNumber: phoneSchema,
  email: z.email('Email không đúng định dạng').optional(),
  address: z.string().trim().max(300).optional(),
  dateOfBirth: z.string().optional(),
  gender: genderSchema.optional(),
  roleCode: z.string().min(1, 'Chọn vai trò'),
  branchId: z.string().optional(),
  username: z
    .string()
    .trim()
    .min(3, 'Tên đăng nhập tối thiểu 3 ký tự')
    .max(50, 'Tên đăng nhập tối đa 50 ký tự')
    .regex(/^[a-z0-9._]+$/, 'Chỉ dùng chữ thường không dấu, số, dấu chấm, gạch dưới'),
  password: z.string().min(8, 'Mật khẩu tối thiểu 8 ký tự').max(72, 'Mật khẩu tối đa 72 ký tự'),
})
export type CreateUserInput = z.infer<typeof createUserSchema>

/** PATCH: field bỏ trống = giữ nguyên; `null` = xoá giá trị (email, địa chỉ…, chi nhánh). */
export const updateUserSchema = z.object({
  fullName: z.string().trim().min(1, 'Thiếu họ tên').max(150).optional(),
  phoneNumber: phoneSchema.optional(),
  email: z.email('Email không đúng định dạng').nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  dateOfBirth: z.string().nullable().optional(),
  gender: genderSchema.nullable().optional(),
  branchId: z.string().nullable().optional(),
  status: userStatusSchema.optional(),
  /** Tuỳ chọn ≤500 (audit v2.1): ghi vào nhật ký USER.STATUS_CHANGED khi đổi trạng thái. */
  reason: z.string().trim().max(500).optional(),
})
export type UpdateUserInput = z.infer<typeof updateUserSchema>

export type UserListQuery = {
  page: number
  limit: number
  search?: string
  roleCode?: string
  branchId?: string
  status?: UserStatus
}
