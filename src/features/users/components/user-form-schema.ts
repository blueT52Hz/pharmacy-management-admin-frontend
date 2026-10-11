import { z } from 'zod'
import { updateUserSchema } from '@/api/contract'

/**
 * Schema của FORM (khác contract): thêm ô nhập lại mật khẩu, và password là
 * chuỗi ('' = không đổi khi sửa). Bắt buộc password khi tạo kiểm ở superRefine.
 * Ràng buộc "phải chọn chi nhánh" cần danh sách role nên kiểm trong dialog.
 */
export const userFormSchema = updateUserSchema
  .omit({ password: true })
  .extend({
    isCreate: z.boolean(),
    password: z.string(),
    confirmPassword: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.isCreate && v.password.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['password'], message: 'Nhập mật khẩu' })
    }
    if (v.password.length > 0 && v.password.length < 8) {
      ctx.addIssue({ code: 'custom', path: ['password'], message: 'Mật khẩu tối thiểu 8 ký tự' })
    }
    if (v.password !== v.confirmPassword) {
      ctx.addIssue({
        code: 'custom',
        path: ['confirmPassword'],
        message: 'Mật khẩu nhập lại không khớp',
      })
    }
  })

export type UserFormValues = z.infer<typeof userFormSchema>
