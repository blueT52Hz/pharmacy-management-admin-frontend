import { AxiosError } from 'axios'
import { create } from 'zustand'

/**
 * Đa phiên đăng nhập (BE 2-12): phiên bị thu hồi trả 401 / 1303 (SESSION_REVOKED) kèm `details.reason`. Module này
 * gom MỘT lần mọi 401 thu hồi của cùng một đợt (nhiều request cùng lúc), giữ câu báo cho trang đăng nhập đọc ra và
 * gọi listener (main.tsx) để đưa người dùng về trang đăng nhập.
 */

/** Bản sao enum `SessionRevokeReason` của BE. */
export const SESSION_REVOKE_REASONS = [
  'LOGOUT',
  'LOGOUT_ALL',
  'SESSION_LIMIT',
  'RELOGIN',
  'PASSWORD_CHANGED',
  'PASSWORD_RESET',
  'REVOKED_BY_USER',
  'USER_INACTIVE',
  'ADMIN',
] as const
export type SessionRevokeReason = (typeof SESSION_REVOKE_REASONS)[number]

/** Câu dự phòng khi BE không kèm `message` (cùng câu với `sessionRevokedMessages` của BE). */
export const SESSION_REVOKE_MESSAGES: Record<SessionRevokeReason, string> = {
  LOGOUT: 'Phiên đăng nhập đã đăng xuất',
  LOGOUT_ALL: 'Tài khoản đã đăng xuất khỏi tất cả thiết bị',
  SESSION_LIMIT: 'Bạn đã bị đăng xuất vì tài khoản đăng nhập quá 5 thiết bị',
  RELOGIN: 'Phiên cũ đã được thay bằng lần đăng nhập mới trên trình duyệt này',
  PASSWORD_CHANGED: 'Mật khẩu đã được đổi, vui lòng đăng nhập lại',
  PASSWORD_RESET: 'Mật khẩu đã được quản trị viên đặt lại, vui lòng đăng nhập lại',
  REVOKED_BY_USER: 'Thiết bị này đã bị đăng xuất từ thiết bị khác',
  USER_INACTIVE: 'Tài khoản đã bị khoá hoặc ngừng hoạt động',
  ADMIN: 'Phiên đăng nhập đã bị quản trị viên thu hồi',
}

/** Không rõ lý do (dữ liệu cũ, không có `details`) — đúng câu BE `ErrorCode.SESSION_REVOKED`. */
export const SESSION_REVOKED_DEFAULT_MESSAGE = 'Phiên đăng nhập đã bị thu hồi'

/** Do chính người dùng chủ động trên trình duyệt này (đăng xuất, đăng nhập lại) — không báo gì. */
const SILENT_REASONS: ReadonlySet<string> = new Set<SessionRevokeReason>(['LOGOUT', 'RELOGIN'])

export interface SessionRevokedNotice {
  reason: SessionRevokeReason | null
  message: string
}

/** 401 có mã SESSION_REVOKED (dữ liệu lỗi đã qua `toFeApiError`) → lý do + câu báo; khác → null. */
export function sessionRevokedInfo(error: unknown): SessionRevokedNotice | null {
  if (!(error instanceof AxiosError) || error.response?.status !== 401) return null
  const data = error.response.data as { code?: unknown; message?: unknown; details?: unknown } | undefined
  if (data?.code !== 'SESSION_REVOKED') return null
  const raw = (data.details as { reason?: unknown } | undefined)?.reason
  const reason = SESSION_REVOKE_REASONS.find((r) => r === raw) ?? null
  // Ưu tiên câu của BE (đã theo lý do); thiếu thì tra theo lý do.
  const message =
    (typeof data.message === 'string' && data.message.trim()) ||
    (reason ? SESSION_REVOKE_MESSAGES[reason] : SESSION_REVOKED_DEFAULT_MESSAGE)
  return { reason, message }
}

/** 1303 có kèm `details.reason` — phiên THẬT SỰ bị thu hồi với lý do rõ (đường thiết bị bị đá chính). */
export const hasSessionRevokeReason = (error: unknown) => sessionRevokedInfo(error)?.reason != null

export const isSilentRevokeReason = (reason: string | null) => reason !== null && SILENT_REASONS.has(reason)

/** Câu báo chờ trang đăng nhập hiện. Chỉ nằm trong bộ nhớ, F5 trang đăng nhập thì mất (không cần giữ). */
interface SessionNoticeState {
  notice: SessionRevokedNotice | null
  clear: () => void
}

export const useSessionNoticeStore = create<SessionNoticeState>()((set) => ({
  notice: null,
  clear: () => set({ notice: null }),
}))

/**
 * Cờ "phiên này đã kết thúc": bật ở lần 401 thu hồi ĐẦU TIÊN (hoặc khi chính tab này đăng xuất), các 401 sau của
 * cùng đợt bỏ qua — không báo / điều hướng lặp. Tắt lại khi có access token mới (đăng nhập / refresh thành công).
 */
let ended = false
let listener: ((notice: SessionRevokedNotice) => void) | null = null

/** main.tsx đăng ký: rời app về trang đăng nhập. Trả hàm huỷ đăng ký. */
export function onSessionRevoked(fn: (notice: SessionRevokedNotice) => void): () => void {
  listener = fn
  return () => {
    if (listener === fn) listener = null
  }
}

/** Gọi từ interceptor cho mọi lỗi. Trả true nếu đây là lần thu hồi đầu tiên được xử lý. */
export function reportSessionRevoked(error: unknown): boolean {
  const info = sessionRevokedInfo(error)
  if (!info || ended) return false
  ended = true
  if (!isSilentRevokeReason(info.reason)) useSessionNoticeStore.setState({ notice: info })
  listener?.(info)
  return true
}

/**
 * Tab này tự kết thúc phiên (đăng xuất, đổi mật khẩu, đăng xuất mọi thiết bị / thiết bị này): 401 thu hồi đến muộn
 * của các request đang bay không được báo "bị đăng xuất" nữa.
 */
export function markSessionEndedLocally() {
  ended = true
}

/** Có token mới → phiên mới sống, lần thu hồi sau lại được báo. */
export function resetSessionEnded() {
  ended = false
}

/** QueryCache: 401 của đợt đã xử lý thì không báo "hết hạn" / điều hướng thêm. */
export const isSessionEnded = () => ended
