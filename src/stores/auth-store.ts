import { create } from 'zustand'
import type { Session, User } from '@/api/contract'
import { clearAuthTokens, setAuthTokens } from '@/api/client'
import { getCookie, removeCookie, setCookie } from '@/lib/cookies'

const ACCESS_TOKEN_KEY = 'pharmacy_access_token'
const REFRESH_TOKEN_KEY = 'pharmacy_refresh_token'

interface AuthState {
  auth: {
    session: Session | null
    /** Bản sao session.user cho chỗ chỉ cần hiển thị tên (profile, in hoá đơn). */
    user: User | null
    accessToken: string
    refreshToken: string
    setSession: (session: Session | null) => void
    setTokens: (accessToken: string, refreshToken: string) => void
    reset: () => void
  }
}

const readCookie = (key: string) => {
  const raw = getCookie(key)
  if (!raw) return ''
  try {
    return JSON.parse(raw) as string
  } catch {
    return ''
  }
}

export const useAuthStore = create<AuthState>()((set) => {
  const access = readCookie(ACCESS_TOKEN_KEY)
  const refresh = readCookie(REFRESH_TOKEN_KEY)
  // Token đọc từ cookie phải đẩy xuống axios ngay, nếu không request
  // đầu tiên sau khi reload sẽ đi mà không có header.
  if (access) setAuthTokens(access, refresh)

  return {
    auth: {
      session: null,
      user: null,
      accessToken: access,
      refreshToken: refresh,
      setSession: (session) =>
        set((s) => ({ ...s, auth: { ...s.auth, session, user: session?.user ?? null } })),
      setTokens: (accessToken, refreshToken) =>
        set((s) => {
          setCookie(ACCESS_TOKEN_KEY, JSON.stringify(accessToken))
          setCookie(REFRESH_TOKEN_KEY, JSON.stringify(refreshToken))
          setAuthTokens(accessToken, refreshToken)
          return { ...s, auth: { ...s.auth, accessToken, refreshToken } }
        }),
      reset: () =>
        set((s) => {
          removeCookie(ACCESS_TOKEN_KEY)
          removeCookie(REFRESH_TOKEN_KEY)
          clearAuthTokens()
          return {
            ...s,
            auth: { ...s.auth, session: null, user: null, accessToken: '', refreshToken: '' },
          }
        }),
    },
  }
})
