import { z } from 'zod'
import { idSchema } from './common'
import { permissionCodeSchema } from './permission'
import { userSchema } from './user'

export const loginRequestSchema = z.object({
  username: z.string().min(3, 'Tên đăng nhập phải có ít nhất 3 ký tự'),
  password: z.string().min(6, 'Mật khẩu phải có ít nhất 6 ký tự'),
})
export type LoginRequest = z.infer<typeof loginRequestSchema>

/**
 * Phiên làm việc: quyền hiệu lực do SERVER tính (hợp quyền mọi role).
 * Không nhét vào JWT để đổi role có hiệu lực ngay, không chờ token hết hạn.
 */
export const sessionSchema = z.object({
  user: userSchema,
  roles: z.array(z.object({ id: idSchema, name: z.string() })),
  permissions: z.array(permissionCodeSchema),
  isSuperAdmin: z.boolean(),
})
export type Session = z.infer<typeof sessionSchema>

export const loginResponseSchema = z.object({
  accessToken: z.string().min(1, 'Thiếu access token'),
  refreshToken: z.string().min(1, 'Thiếu refresh token'),
  session: sessionSchema,
})
export type LoginResponse = z.infer<typeof loginResponseSchema>

export const jwtPayloadSchema = z.object({
  sub: idSchema,
  exp: z.number().int('Thời điểm hết hạn phải là số nguyên'),
})
export type JwtPayload = z.infer<typeof jwtPayloadSchema>
