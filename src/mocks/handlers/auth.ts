import { http, HttpResponse } from 'msw'
import { z } from 'zod'
import { loginRequestSchema, type ApiError, type Session, type User } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import {
  SESSION_REVOKED_DEFAULT_MESSAGE,
  SESSION_REVOKE_MESSAGES,
  type SessionRevokeReason,
} from '@/api/session-revoked'
import { decodeToken, isExpired, signToken } from '@/mocks/domain/jwt'
import {
  findSession,
  liveSessionsOf,
  openSession,
  revokeSessions,
  toAuthSessionView,
  touchSession,
} from '@/mocks/lib/auth-sessions'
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

const signAccess = (u: { id: string }, sid: string) =>
  signToken({ sub: u.id, sid, exp: Math.floor(Date.now() / 1000) + TTL_ACCESS })

/** Sid của "cookie" refresh hiện tại (phiên của trình duyệt này). */
const cookieSid = () => decodeToken(readRefresh() ?? '')?.sid

/**
 * Như BE `sessionRevokedError`: 401 / SESSION_REVOKED kèm `details.reason` và câu theo lý do; không rõ lý do (phiên
 * đã bị dọn, dữ liệu cũ) thì đúng body cũ, không có `details`.
 */
const sessionRevoked = (reason: SessionRevokeReason | undefined) =>
  reason
    ? err(401, 'SESSION_REVOKED', SESSION_REVOKE_MESSAGES[reason], { reason })
    : err(401, 'SESSION_REVOKED', SESSION_REVOKED_DEFAULT_MESSAGE)

const invalidToken = () => err(401, 'INVALID_TOKEN', 'Token không hợp lệ hoặc không được cung cấp')
const tokenExpired = () => err(401, 'TOKEN_EXPIRED', 'Token đã hết hạn')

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
  // Như BE: mỗi request đều kiểm phiên còn sống — thiết bị khác đăng xuất phiên này / quá 5 thiết bị thì 401 ngay.
  // Token không có `sid` (test tự ký) bỏ qua bước này.
  if (!role && payload.sid) {
    const s = findSession(payload.sid)
    if (!s || s.revokedAt) return sessionRevoked(s?.revokeReason)
    // Như BE: phiên hết hạn tự nhiên (không bị thu hồi) → TOKEN_EXPIRED 1301, không phải SESSION_REVOKED.
    if (Date.parse(s.expiresAt) <= Date.now()) return tokenExpired()
  }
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

/** Sid trong access token của request (mock tự ký; token BE thật không đọc được bằng `decodeToken`). */
const tokenSid = (request: Request) =>
  decodeToken(request.headers.get('Authorization')?.replace('Bearer ', '') ?? '')?.sid

/**
 * Công cụ dev: giả lập trình duyệt này bị thu hồi phiên với lý do cho trước (vd. thiết bị khác bấm "Đăng xuất",
 * quá 5 thiết bị) để xem thông báo ở trang đăng nhập — gọi `__mockAuth.revokeThisBrowser('SESSION_LIMIT')` trong console.
 */
export function mockRevokeThisBrowser(reason: SessionRevokeReason = 'REVOKED_BY_USER'): boolean {
  const sid = cookieSid()
  return sid ? revokeSessions((s) => s.sid === sid, reason) > 0 : false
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

    // Như BE: refresh token vào "cookie", body chỉ có access token. Đa phiên: phiên cũ của trình duyệt này
    // (RELOGIN) và — đủ 5 phiên — mọi phiên cũ (SESSION_LIMIT) bị thu hồi.
    const session = openSession(user.id, cookieSid(), TTL_REFRESH)
    writeRefresh(signToken({ sub: user.id, sid: session.sid, exp: Math.floor(Date.now() / 1000) + TTL_REFRESH }))
    return HttpResponse.json({ accessToken: signAccess(user, session.sid) })
  }),

  // Như BE: đọc refresh token từ cookie, không xoay vòng, chỉ trả access token mới.
  // Không có / sai cookie → INVALID_TOKEN; hết hạn → TOKEN_EXPIRED; phiên bị thu hồi → SESSION_REVOKED kèm lý do.
  // Bị từ chối vì bất kỳ lý do nào thì BE xoá cookie — lần refresh sau là INVALID_TOKEN (lý do chỉ báo một lần).
  http.post('/api/auth/refresh', () => {
    const reject = (res: Response) => {
      writeRefresh(null)
      return res
    }
    const payload = decodeToken(readRefresh() ?? '')
    if (!payload) return reject(invalidToken())
    if (isExpired(payload)) return reject(tokenExpired())
    const session = findSession(payload.sid)
    if (!session) return reject(invalidToken())
    if (session.revokedAt) return reject(sessionRevoked(session.revokeReason))
    if (Date.parse(session.expiresAt) <= Date.now()) return reject(tokenExpired())
    const user = store.users.find((u) => u.id === payload.sub && isUserActive(u))
    if (!user) {
      revokeSessions((s) => s.sid === session.sid, 'USER_INACTIVE')
      return reject(sessionRevoked('USER_INACTIVE'))
    }
    touchSession(session.sid)
    return HttpResponse.json({ accessToken: signAccess(user, session.sid) })
  }),

  http.post('/api/auth/logout', () => {
    const sid = cookieSid()
    if (sid) revokeSessions((s) => s.sid === sid, 'LOGOUT')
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
    revokeSessions((s) => s.userId === auth.user.id, 'PASSWORD_CHANGED')
    writeRefresh(null)
    return HttpResponse.json({ success: true })
  }),

  // Thu hồi mọi phiên của chính mình (kể cả phiên này).
  http.post('/api/auth/logout-all', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    revokeSessions((s) => s.userId === auth.user.id, 'LOGOUT_ALL')
    writeRefresh(null)
    return HttpResponse.json({ success: true })
  }),

  // Thiết bị đang đăng nhập: phiên hiện tại đầu tiên, rồi theo hoạt động gần nhất (như BE).
  http.get('/api/auth/sessions', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const sid = tokenSid(request)
    const lastSeen = (s: { lastUsedAt: string | null; createdAt: string }) => Date.parse(s.lastUsedAt ?? s.createdAt)
    const rows = liveSessionsOf(auth.user.id)
      .map((s) => toAuthSessionView(s, sid))
      .sort((a, b) => Number(b.current) - Number(a.current) || lastSeen(b) - lastSeen(a))
    return HttpResponse.json(rows)
  }),

  // Đăng xuất một thiết bị. Không thuộc mình / đã thu hồi / hết hạn → 404 SESSION_NOT_FOUND (không lộ sid người khác).
  // Đăng xuất chính phiên này ghi LOGOUT (máy này không báo lý do), thiết bị khác ghi REVOKED_BY_USER.
  http.delete('/api/auth/sessions/:sid', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const target = String(params.sid)
    const own = liveSessionsOf(auth.user.id).some((s) => s.sid === target)
    if (!own) return err(404, 'SESSION_NOT_FOUND', 'Không tìm thấy phiên đăng nhập')
    const current = target === tokenSid(request)
    revokeSessions((s) => s.sid === target, current ? 'LOGOUT' : 'REVOKED_BY_USER')
    if (current) writeRefresh(null)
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
