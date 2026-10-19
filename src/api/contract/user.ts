import { z } from 'zod'
import { idSchema } from './common'

/**
 * branchIds rỗng chỉ có nghĩa "mọi chi nhánh" khi một trong các role của user
 * có phạm vi chi nhánh ALL. Ràng buộc đó cần tra role nên kiểm ở server, không ở đây.
 */
export const userSchema = z.object({
  id: idSchema,
  username: z.string().min(1, 'Thiếu tên đăng nhập'),
  fullName: z.string().min(1, 'Thiếu họ tên'),
  email: z.email('Email không đúng định dạng'),
  roleIds: z.array(idSchema),
  branchIds: z.array(idSchema),
  isActive: z.boolean(),
})
export type User = z.infer<typeof userSchema>

const userInputBase = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Tên đăng nhập tối thiểu 3 ký tự')
    .regex(/^[a-z0-9._]+$/, 'Chỉ dùng chữ thường không dấu, số, dấu chấm, gạch dưới'),
  fullName: z.string().trim().min(1, 'Thiếu họ tên'),
  email: z.email('Email không đúng định dạng'),
  roleIds: z.array(idSchema).min(1, 'Chọn ít nhất 1 vai trò'),
  branchIds: z.array(idSchema),
})

const passwordSchema = z.string().min(8, 'Mật khẩu tối thiểu 8 ký tự')

export const createUserSchema = userInputBase.extend({ password: passwordSchema })
export type CreateUserInput = z.infer<typeof createUserSchema>

/** Sửa: bỏ trống password = giữ mật khẩu cũ. */
export const updateUserSchema = userInputBase.extend({ password: passwordSchema.optional() })
export type UpdateUserInput = z.infer<typeof updateUserSchema>

export const userStatusSchema = z.object({ isActive: z.boolean() })
