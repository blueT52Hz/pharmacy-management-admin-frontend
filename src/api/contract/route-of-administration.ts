import { z } from 'zod'
import { idSchema } from './common'

/**
 * Danh mục Đường dùng — người dùng tự thêm được (Spec A2 §3.1).
 * Thay enum routeOfAdministrationSchema của Spec A; Drug lưu routeId.
 */
export const routeSchema = z.object({
  id: idSchema,
  name: z.string().trim().min(1, 'Thiếu tên đường dùng').max(100, 'Tên đường dùng tối đa 100 ký tự'),
})
export type AdministrationRoute = z.infer<typeof routeSchema>

export const createRouteSchema = routeSchema.omit({ id: true })
export type CreateAdministrationRouteInput = z.infer<typeof createRouteSchema>
