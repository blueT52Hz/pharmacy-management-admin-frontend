import { http, HttpResponse } from 'msw'
import { z } from 'zod'
import { loginRequestSchema, type ApiError, type Session, type User } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { decodeToken, isExpired, signToken } from '@/mocks/domain/jwt'
import { buildSession, passwordOf, roleCodeOf, toBeMe, toBePermissionMe } from '@/mocks/lib/session'
import { isUserActive, toUserView } from '@/mocks/lib/user-view'
import type { StoredUser } from '@/mocks/seed/users'
import { store } from '@/mocks/store'

const err = (status: number, code: string, message: string, details?: unknown) =>
  HttpResponse.json({ code, message, details } satisfies ApiError, { status })

const TTL_ACCESS = 60 * 15
const TTL_REFRESH = 60 * 60 * 24

/**
 * Giả lập cookie httpOnly `refreshToken` của BE. Lưu localStorage để F5 vẫn còn phiên
 * như cookie thật — chỉ code mock đọc khoá này, code app không bao giờ đụng tới.
 */
const REFRESH_KEY = 'mock_refresh_cookie'
const readRefresh = () => localStorage.getItem(REFRESH_KEY)
const writeRefresh = (token: string | null) =>
  token ? localStorage.setItem(REFRESH_KEY, token) : localStorage.removeItem(REFRESH_KEY)

const signAccess = (u: { id: string }) =>
  signToken({ sub: u.id, exp: Math.floor(Date.now() / 1000) + TTL_ACCESS })

/** Payload JWT của BE có thêm `role` (mã vai trò). Không xác minh chữ ký — mock chỉ cần biết ai đang gọi. */
function roleOfBeToken(raw: string): string | null {
  try {
    const payload = JSON.parse(atob(raw.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return typeof payload.role === 'string' ? payload.role : null
  } catch {
    return null
  }
}

/**
 * Lấy user từ header Authorization.
 * Trả Response khi không hợp lệ — gọi xong phải kiểm tra bằng instanceof.
 * `user` là dạng FE (`User`); `stored` là bản ghi store mock (handler users/roles cần).
 *
 * Khi `auth` chạy BE thật, token là JWT của BE: id user không có trong store mock, nên các domain
 * còn mock đóng vai user seed CÙNG VAI TRÒ (mỗi vai trò một user seed, quyền chép từ BE).
 */
export function requireAuth(
  request: Request
): { user: User; stored: StoredUser; session: Session } | Response {
  const raw = request.headers.get('Authorization')?.replace('Bearer ', '')
  if (!raw) return err(401, 'UNAUTHORIZED', 'Thiếu token')

  const payload = decodeToken(raw)
  if (!payload || isExpired(payload)) {
    return err(401, 'UNAUTHORIZED', 'Token không hợp lệ hoặc đã hết hạn')
  }

  const role = isRealDomain('auth') ? roleOfBeToken(raw) : null
  // Store được seed lại khi reload; token cũ có thể trỏ tới user không còn tồn tại.
  // Vai trò tự tạo (không có user seed cùng mã) → đóng vai SALES_STAFF, vai trò BRANCH ít quyền nhất.
  // Chỉ gặp ở chế độ trộn (auth thật, domain khác còn mock); domain mock là tạm nên không cần chính xác hơn.
  const user = role
    ? (store.users.find((u) => isUserActive(u) && roleCodeOf(u) === role) ??
      store.users.find((u) => isUserActive(u) && roleCodeOf(u) === 'SALES_STAFF'))
    : store.users.find((u) => u.id === payload.sub && isUserActive(u))
  if (!user) return err(401, 'UNAUTHORIZED', 'Người dùng không tồn tại')

  return { user: toUserView(user), stored: user, session: buildSession(user) }
}

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(72),
})

/** Đúng các endpoint auth BE có — tắt cả khối khi `VITE_REAL_DOMAINS` chứa `auth`. */
export const authHandlers = [
  http.post('/api/auth/login', async ({ request }) => {
    const parsed = loginRequestSchema.safeParse(await request.json())
    if (!parsed.success) {
      return err(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }

    const user = store.users.find((u) => u.username === parsed.data.username && isUserActive(u))
    if (!user || parsed.data.password !== passwordOf(user.id)) {
      return err(401, 'INVALID_CREDENTIALS', 'Tên đăng nhập hoặc mật khẩu không đúng')
    }

    // Như BE: refresh token vào "cookie", body chỉ có access token.
    writeRefresh(signToken({ sub: user.id, exp: Math.floor(Date.now() / 1000) + TTL_REFRESH }))
    return HttpResponse.json({ accessToken: signAccess(user) })
  }),

  // Như BE: đọc refresh token từ cookie, không xoay vòng, chỉ trả access token mới.
  http.post('/api/auth/refresh', () => {
    const payload = decodeToken(readRefresh() ?? '')
    const user = payload && !isExpired(payload)
      ? store.users.find((u) => u.id === payload.sub && isUserActive(u))
      : undefined
    if (!user) {
      writeRefresh(null)
      return err(401, 'SESSION_REVOKED', 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại')
    }
    return HttpResponse.json({ accessToken: signAccess(user) })
  }),

  http.post('/api/auth/logout', () => {
    writeRefresh(null)
    return HttpResponse.json({ success: true })
  }),

  // Sai mật khẩu hiện tại: 1100 / 401 (INVALID_CREDENTIALS) — FE không được refresh với mã này.
  // Đúng: đổi mật khẩu, thu hồi phiên (xoá cookie giả), như BE.
  http.post('/api/auth/change-password', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const parsed = changePasswordSchema.safeParse(await request.json())
    if (!parsed.success) {
      return err(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    if (parsed.data.currentPassword !== passwordOf(auth.user.id)) {
      return err(401, 'INVALID_CREDENTIALS', 'Mật khẩu hiện tại không đúng')
    }
    store.passwords[auth.user.id] = parsed.data.newPassword
    writeRefresh(null)
    return HttpResponse.json({ success: true })
  }),

  // Thu hồi mọi phiên của chính mình: mock chỉ có một "cookie" nên xoá nó là đủ.
  http.post('/api/auth/logout-all', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    writeRefresh(null)
    return HttpResponse.json({ success: true })
  }),

  http.get('/api/auth/me', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    return HttpResponse.json(toBeMe(auth.stored))
  }),

  http.get('/api/permission/me', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    return HttpResponse.json(toBePermissionMe(auth.stored))
  }),
]
