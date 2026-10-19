import { create } from 'zustand'
import type { Session, SessionUser } from '@/api/contract'
import { clearAccessToken } from '@/api/client'

/**
 * Phiên đăng nhập CHỈ nằm trong bộ nhớ, không ghi cookie/localStorage. Access token do
 * `api/client` giữ; refresh token do BE giữ trong cookie httpOnly. Reload trang thì route
 * `_authenticated` gọi `/auth/refresh` lấy lại access token rồi nạp lại session.
 */
interface AuthState {
  auth: {
    session: Session | null
    /** Bản sao session.user cho chỗ chỉ cần hiển thị tên (profile, in hoá đơn). */
    user: SessionUser | null
    setSession: (session: Session | null) => void
    reset: () => void
  }
}

export const useAuthStore = create<AuthState>()((set) => ({
  auth: {
    session: null,
    user: null,
    setSession: (session) =>
      set((s) => ({ ...s, auth: { ...s.auth, session, user: session?.user ?? null } })),
    reset: () =>
      set((s) => {
        clearAccessToken()
        return { ...s, auth: { ...s.auth, session: null, user: null } }
      }),
  },
}))
