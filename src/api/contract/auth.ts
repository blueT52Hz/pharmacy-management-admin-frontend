import { z } from 'zod'
import { idSchema } from './common'
import { permissionCodeSchema } from './permission'

export const loginRequestSchema = z.object({
  username: z.string().min(3, 'Tên đăng nhập phải có ít nhất 3 ký tự'),
  password: z.string().min(6, 'Mật khẩu phải có ít nhất 6 ký tự'),
})
export type LoginRequest = z.infer<typeof loginRequestSchema>

/**
 * Phiên làm việc: quyền hiệu lực do SERVER tính (hợp quyền mọi role).
 * Không nhét vào JWT để đổi role có hiệu lực ngay, không chờ token hết hạn.
 */
/** Phạm vi chi nhánh theo vai trò (BE `branchScopeKindOf`): ALL = mọi chi nhánh, BRANCH = chỉ `branchId`, NONE = không dùng trang quản trị. */
export const branchScopeSchema = z.enum(['ALL', 'BRANCH', 'NONE'])
export type BranchScope = z.infer<typeof branchScopeSchema>

/**
 * User trong phiên: giữ dạng mảng `roleIds`/`branchIds` do `be-session-adapter` dựng từ `/auth/me`.
 * Khác `userSchema` (user trong danh sách quản trị, `contract/user.ts`).
 */
export const sessionUserSchema = z.object({
  id: idSchema,
  username: z.string().min(1, 'Thiếu tên đăng nhập'),
  fullName: z.string().min(1, 'Thiếu họ tên'),
  email: z.email('Email không đúng định dạng'),
  roleIds: z.array(idSchema),
  branchIds: z.array(idSchema),
  isActive: z.boolean(),
})
export type SessionUser = z.infer<typeof sessionUserSchema>

export const sessionSchema = z.object({
  user: sessionUserSchema,
  /** `name` = MÃ vai trò (vd `SALES_STAFF`) từ `/permission/me.role`, không phải tên hiển thị. */
  roles: z.array(z.object({ id: idSchema, name: z.string() })),
  permissions: z.array(permissionCodeSchema),
  isSuperAdmin: z.boolean(),
  branchScope: branchScopeSchema,
})
export type Session = z.infer<typeof sessionSchema>

/** BE chỉ trả access token; refresh token nằm trong cookie httpOnly. Session nạp riêng sau đó. */
export const loginResponseSchema = z.object({
  accessToken: z.string().min(1, 'Thiếu access token'),
})
export type LoginResponse = z.infer<typeof loginResponseSchema>

export const jwtPayloadSchema = z.object({
  sub: idSchema,
  exp: z.number().int('Thời điểm hết hạn phải là số nguyên'),
  /** Mã phiên (BE ghi `sid` vào JWT); mock dùng để biết token thuộc phiên nào. */
  sid: z.string().optional(),
})
export type JwtPayload = z.infer<typeof jwtPayloadSchema>

/**
 * Một phiên đăng nhập còn sống của chính mình — `GET /auth/sessions` (đa phiên, BE 2-12, tối đa 5 phiên).
 * `device` do BE dựng từ user-agent; `current` = phiên của chính request đang gọi.
 */
export const authSessionSchema = z.object({
  sid: z.string().min(1, 'Thiếu mã phiên'),
  device: z.string(),
  userAgent: z.string().nullish().transform((v) => v ?? null),
  ip: z.string().nullish().transform((v) => v ?? null),
  createdAt: z.string(),
  lastUsedAt: z.string().nullish().transform((v) => v ?? null),
  expiresAt: z.string(),
  current: z.boolean(),
})
export type AuthSession = z.infer<typeof authSessionSchema>

/** Số phiên tối đa mỗi tài khoản (BE `MAX_SESSIONS_PER_USER`): đăng nhập phiên thứ 6 thu hồi cả 5 phiên cũ. */
export const MAX_AUTH_SESSIONS = 5
