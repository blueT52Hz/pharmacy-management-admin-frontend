import { z } from 'zod'

/** Mọi lỗi nghiệp vụ đều trả về hình này. Backend phải giữ đúng hợp đồng. */
export const apiErrorSchema = z.object({
  code: z.string().min(1, 'Thiếu mã lỗi'),
  message: z.string().min(1, 'Thiếu nội dung lỗi'),
  details: z.unknown().optional(),
})
export type ApiError = z.infer<typeof apiErrorSchema>

export const idSchema = z.string().min(1, 'Thiếu mã định danh')
