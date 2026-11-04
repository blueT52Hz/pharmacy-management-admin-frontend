import { z } from 'zod'
import { genderSchema } from '@/api/contract'
import { branchScopeOfRole } from '@/lib/branch-scope'

const phone = z
  .string()
  .trim()
  .regex(/^(0|\+?84)\d{9}$/, 'Số điện thoại không đúng định dạng')

/**
 * Schema của FORM (khác contract): mọi ô là chuỗi ('' = bỏ trống), thêm ô nhập lại mật khẩu.
 * Tạo mới: bắt buộc username + mật khẩu. Chi nhánh bắt buộc khi vai trò thuộc phạm vi BRANCH.
 */
export const userFormSchema = z
  .object({
    isCreate: z.boolean(),
    fullName: z.string().trim().min(1, 'Nhập họ tên').max(150),
    phoneNumber: phone,
    email: z
      .string()
      .trim()
      .refine((v) => v === '' || z.email().safeParse(v).success, 'Email không đúng định dạng'),
    address: z.string().trim().max(300, 'Địa chỉ tối đa 300 ký tự'),
    dateOfBirth: z.string(),
    gender: z.union([genderSchema, z.literal('')]),
    roleCode: z.string().min(1, 'Chọn vai trò'),
    /** Vai trò lúc mở form sửa ('' khi tạo) — đổi khác thì bắt buộc `roleReason`. */
    originalRoleCode: z.string(),
    /** Lý do đổi vai trò: BE bắt buộc 1–500 ký tự (audit v2.1), ghi vào nhật ký. */
    roleReason: z.string().trim().max(500, 'Lý do tối đa 500 ký tự'),
    branchId: z.string(),
    username: z.string().trim(),
    password: z.string(),
    confirmPassword: z.string(),
  })
  .superRefine((v, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message })
    if (v.roleCode && branchScopeOfRole(v.roleCode) === 'BRANCH' && !v.branchId) {
      issue('branchId', 'Vai trò này bắt buộc chọn chi nhánh')
    }
    if (!v.isCreate && v.roleCode !== v.originalRoleCode && !v.roleReason) {
      issue('roleReason', 'Nhập lý do đổi vai trò')
    }
    if (!v.isCreate) return
    if (v.username.length < 3 || v.username.length > 50) {
      issue('username', 'Tên đăng nhập 3–50 ký tự')
    } else if (!/^[a-z0-9._]+$/.test(v.username)) {
      issue('username', 'Chỉ dùng chữ thường không dấu, số, dấu chấm, gạch dưới')
    }
    if (v.password.length < 8 || v.password.length > 72) {
      issue('password', 'Mật khẩu 8–72 ký tự')
    }
    if (v.password !== v.confirmPassword) {
      issue('confirmPassword', 'Mật khẩu nhập lại không khớp')
    }
  })

export type UserFormValues = z.infer<typeof userFormSchema>
