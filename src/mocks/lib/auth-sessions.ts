import { MAX_AUTH_SESSIONS, type AuthSession } from '@/api/contract'
import type { SessionRevokeReason } from '@/api/session-revoked'

/**
 * Giả lập bảng `refresh_tokens` của BE (đa phiên, tối đa 5 phiên mỗi người). Lưu localStorage để F5 vẫn còn — giống
 * cookie giả `mock_refresh_cookie`. Chỉ code mock đọc khoá này.
 */
export interface MockAuthSession {
  sid: string
  userId: string
  userAgent: string | null
  ip: string | null
  createdAt: string
  lastUsedAt: string | null
  expiresAt: string
  revokedAt?: string
  revokeReason?: SessionRevokeReason
}

const KEY = 'mock_auth_sessions'
/** Giữ cả phiên đã thu hồi để refresh báo đúng lý do; cắt bớt cho localStorage khỏi phình. */
const MAX_ROWS = 60

export function readSessions(): MockAuthSession[] {
  try {
    const rows = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(rows) ? rows : []
  } catch {
    return []
  }
}

function writeSessions(rows: MockAuthSession[]) {
  localStorage.setItem(KEY, JSON.stringify(rows.slice(-MAX_ROWS)))
}

const isLive = (s: MockAuthSession, now = Date.now()) => !s.revokedAt && Date.parse(s.expiresAt) > now

export const findSession = (sid: string | undefined) =>
  sid ? readSessions().find((s) => s.sid === sid) : undefined

export const liveSessionsOf = (userId: string) => readSessions().filter((s) => s.userId === userId && isLive(s))

/** Thu hồi các phiên còn sống khớp điều kiện, ghi lý do. Trả số phiên bị thu hồi. */
export function revokeSessions(match: (s: MockAuthSession) => boolean, reason: SessionRevokeReason): number {
  const now = new Date().toISOString()
  let count = 0
  writeSessions(
    readSessions().map((s) => {
      if (!isLive(s) || !match(s)) return s
      count += 1
      return { ...s, revokedAt: now, revokeReason: reason }
    })
  )
  return count
}

export function touchSession(sid: string) {
  writeSessions(readSessions().map((s) => (s.sid === sid ? { ...s, lastUsedAt: new Date().toISOString() } : s)))
}

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString()

/** Hai thiết bị demo cho lần đăng nhập đầu của mỗi người — danh sách "Thiết bị đang đăng nhập" có gì để xem. */
function demoSessions(userId: string, expiresAt: string): MockAuthSession[] {
  return [
    {
      sid: crypto.randomUUID(),
      userId,
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
      ip: '113.161.42.7',
      createdAt: minutesAgo(60 * 26),
      lastUsedAt: minutesAgo(45),
      expiresAt,
    },
    {
      sid: crypto.randomUUID(),
      userId,
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
      ip: '14.232.10.88',
      createdAt: minutesAgo(60 * 50),
      lastUsedAt: null,
      expiresAt,
    },
  ]
}

/**
 * Đăng nhập như BE: thu hồi phiên cũ của chính trình duyệt này (RELOGIN, chỉ khi cùng người), đủ 5 phiên thì thu hồi
 * HẾT (SESSION_LIMIT) rồi mới tạo phiên mới.
 */
export function openSession(userId: string, previousSid: string | undefined, ttlSeconds: number): MockAuthSession {
  if (previousSid) revokeSessions((s) => s.sid === previousSid && s.userId === userId, 'RELOGIN')
  if (liveSessionsOf(userId).length >= MAX_AUTH_SESSIONS) revokeSessions((s) => s.userId === userId, 'SESSION_LIMIT')

  const now = new Date()
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000).toISOString()
  const rows = readSessions()
  const firstTime = !rows.some((s) => s.userId === userId)
  const session: MockAuthSession = {
    sid: crypto.randomUUID(),
    userId,
    userAgent: typeof navigator === 'undefined' ? null : navigator.userAgent,
    ip: '127.0.0.1',
    createdAt: now.toISOString(),
    lastUsedAt: null,
    expiresAt,
  }
  writeSessions([...rows, ...(firstTime ? demoSessions(userId, expiresAt) : []), session])
  return session
}

/**
 * Tên thiết bị từ user-agent — chép nguyên `describeUserAgent` của BE (`user-agent.util.ts`): "Chrome · Windows",
 * "Safari · iOS"; không nhận ra gì thì "Thiết bị không xác định". Thứ tự kiểm tra quan trọng (Edge/Opera mang chuỗi
 * "Chrome", Chrome mang chuỗi "Safari").
 */
const BROWSERS: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/coc_coc_browser/i, 'Cốc Cốc'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\/|Chromium\//, 'Chrome'],
  [/Version\/[\d.]+.*Safari\//, 'Safari'],
  [/PostmanRuntime\//, 'Postman'],
  [/^curl\//, 'curl'],
  [/okhttp\//i, 'Ứng dụng Android'],
  [/^Dart\//, 'Ứng dụng di động'],
]

const SYSTEMS: [RegExp, string][] = [
  [/Windows/, 'Windows'],
  [/Android/, 'Android'],
  [/iPhone|iPad|iPod/, 'iOS'],
  [/CrOS/, 'ChromeOS'],
  [/Mac OS X|Macintosh/, 'macOS'],
  [/Linux/, 'Linux'],
]

export const UNKNOWN_DEVICE = 'Thiết bị không xác định'

export function describeUserAgent(ua: string | null | undefined): string {
  if (!ua) return UNKNOWN_DEVICE
  const browser = BROWSERS.find(([pattern]) => pattern.test(ua))?.[1]
  const system = SYSTEMS.find(([pattern]) => pattern.test(ua))?.[1]
  const parts = [browser, system].filter((part): part is string => !!part)
  return parts.length ? parts.join(' · ') : UNKNOWN_DEVICE
}

export function toAuthSessionView(s: MockAuthSession, currentSid: string | undefined): AuthSession {
  return {
    sid: s.sid,
    device: describeUserAgent(s.userAgent),
    userAgent: s.userAgent,
    ip: s.ip,
    createdAt: s.createdAt,
    lastUsedAt: s.lastUsedAt,
    expiresAt: s.expiresAt,
    current: s.sid === currentSid,
  }
}
