import { toBase64Utf8 } from '@/mocks/lib/base64'
import { DQG_SANDBOX_ACCOUNTS } from '@/mocks/seed/dqg-connections'
import { store } from '@/mocks/store'
import type { DqgAccessToken } from './dqg-types'

/**
 * Mô phỏng POST /auth/login của CSDL Dược
 * (docs-sandbox.csdlduoc.com.vn/xac-thuc-bang-tai-khoan): form-urlencoded,
 * `username` + `password` Base64; trả access_token / token_type / expires_in.
 */

/** Giả định — spec chỉ nói 429 "vượt quá giới hạn", không nêu ngưỡng. */
const RATE_WINDOW_MS = 60_000
const MAX_FAILURES = 5
/** Giả định — spec chỉ nói `expires_in` tính bằng giây. */
const TOKEN_TTL_S = 3600

export type DqgLoginResult =
  | { ok: true; username: string; passwordB64: string; token: DqgAccessToken }
  | { ok: false; status: 400 | 422 | 429; code: string; error: string }

export function simulateDqgLogin(
  username: string | undefined,
  password: string | undefined,
  now = Date.now()
): DqgLoginResult {
  const user = username?.trim()
  if (!user || !password) {
    return { ok: false, status: 400, code: 'DQG_LOGIN_MISSING', error: 'Thiếu tên đăng nhập hoặc mật khẩu CSDL Dược' }
  }

  const recent = (store.dqgLoginFailures[user] ?? []).filter((t) => now - t < RATE_WINDOW_MS)
  store.dqgLoginFailures[user] = recent
  if (recent.length >= MAX_FAILURES) {
    return {
      ok: false, status: 429, code: 'DQG_RATE_LIMITED',
      error: 'Đăng nhập CSDL Dược sai quá nhiều lần, vui lòng thử lại sau 1 phút',
    }
  }

  const passwordB64 = toBase64Utf8(password)
  const account = DQG_SANDBOX_ACCOUNTS.find((a) => a.username === user)
  if (!account || toBase64Utf8(account.password) !== passwordB64) {
    recent.push(now)
    // 422 chứ KHÔNG 401: interceptor axios coi 401 là phiên app hết hạn và đăng xuất.
    return {
      ok: false, status: 422, code: 'DQG_LOGIN_INVALID',
      error: 'Tên đăng nhập hoặc mật khẩu CSDL Dược không đúng',
    }
  }

  delete store.dqgLoginFailures[user]
  return {
    ok: true,
    username: user,
    passwordB64,
    token: {
      accessToken: `sim-${user}-${now}`,
      expiresAt: new Date(now + TOKEN_TTL_S * 1000).toISOString(),
    },
  }
}

/** '0109876543' → '0109****43'. Chuỗi ngắn che hết. */
export const maskDqgUsername = (u: string): string =>
  u.length <= 6 ? '******' : `${u.slice(0, 4)}****${u.slice(-2)}`
