import { http, HttpResponse } from 'msw'
import {
  loginRequestSchema,
  verifyPasswordSchema,
  type ApiError,
  type Session,
  type User,
} from '@/api/contract'
import { decodeToken, isExpired, signToken } from '@/mocks/domain/jwt'
import { buildSession, passwordOf } from '@/mocks/lib/session'
import { store } from '@/mocks/store'

const err = (status: number, code: string, message: string, details?: unknown) =>
  HttpResponse.json({ code, message, details } satisfies ApiError, { status })

const TTL_ACCESS = 60 * 15
const TTL_REFRESH = 60 * 60 * 24

const tokensFor = (u: User) => {
  const now = Math.floor(Date.now() / 1000)
  return {
    accessToken: signToken({ sub: u.id, exp: now + TTL_ACCESS }),
    refreshToken: signToken({ sub: u.id, exp: now + TTL_REFRESH }),
  }
}

/**
 * Lấy user từ header Authorization.
 * Trả Response khi không hợp lệ — gọi xong phải kiểm tra bằng instanceof.
 */
export function requireAuth(
  request: Request
): { user: User; session: Session } | Response {
  const raw = request.headers.get('Authorization')?.replace('Bearer ', '')
  if (!raw) return err(401, 'UNAUTHORIZED', 'Thiếu token')

  const payload = decodeToken(raw)
  if (!payload || isExpired(payload)) {
    return err(401, 'UNAUTHORIZED', 'Token không hợp lệ hoặc đã hết hạn')
  }

  // Store được seed lại khi reload; token cũ có thể trỏ tới user không còn tồn tại.
  const user = store.users.find((u) => u.id === payload.sub && u.isActive)
  if (!user) return err(401, 'UNAUTHORIZED', 'Người dùng không tồn tại')

  return { user, session: buildSession(user) }
}

export const authHandlers = [
  http.post('/api/auth/login', async ({ request }) => {
    const parsed = loginRequestSchema.safeParse(await request.json())
    if (!parsed.success) {
      return err(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }

    const user = store.users.find(
      (u) => u.username === parsed.data.username && u.isActive
    )
    if (!user || parsed.data.password !== passwordOf(user.id)) {
      return err(401, 'INVALID_CREDENTIALS', 'Tên đăng nhập hoặc mật khẩu không đúng')
    }

    return HttpResponse.json({ ...tokensFor(user), session: buildSession(user) })
  }),

  http.post('/api/auth/refresh', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    return HttpResponse.json(tokensFor(auth.user))
  }),

  // Nhập lại mật khẩu để gắn trách nhiệm vào MỘT người cụ thể (ghi đè cảnh báo
  // major): session đang mở không chứng minh được ai đang đứng ở quầy.
  // Chỉ so mật khẩu của CHÍNH user đang đăng nhập, không nhận username từ body.
  http.post('/api/auth/verify-password', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const parsed = verifyPasswordSchema.safeParse(await request.json())
    if (!parsed.success) {
      return err(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    if (parsed.data.password !== passwordOf(auth.user.id)) {
      return err(401, 'INVALID_PASSWORD', 'Mật khẩu không đúng')
    }
    return HttpResponse.json({ ok: true })
  }),

  http.get('/api/auth/me',({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    return HttpResponse.json(auth.session)
  }),
]
