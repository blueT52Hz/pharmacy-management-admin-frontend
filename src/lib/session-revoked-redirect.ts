import { useAuthStore } from '@/stores/auth-store'

interface SessionRevokedRedirectDeps {
  /** URL hiện tại (gồm search) — giữ làm `redirect` để đăng nhập lại quay về đúng chỗ. */
  currentHref: () => string
  /** Điều hướng (replace) về `/sign-in?redirect=…`. */
  toSignIn: (redirect: string) => Promise<unknown>
  clearCache: () => void
}

/**
 * Listener cho `onSessionRevoked` (main.tsx). Phiên bị thu hồi (quá 5 thiết bị, đổi mật khẩu, bị đăng xuất từ thiết
 * bị khác...) — interceptor gọi đúng MỘT lần mỗi đợt; câu báo lý do đã nằm trong store, trang đăng nhập tự hiện.
 * Thứ tự như useEndSession: rời trang TRƯỚC rồi mới xoá phiên + cache. Chưa vào app (F5, beforeLoad đang refresh,
 * store chưa có session) thì bỏ qua — beforeLoad tự chuyển về đăng nhập.
 */
export function createSessionRevokedRedirect({ currentHref, toSignIn, clearCache }: SessionRevokedRedirectDeps) {
  return async () => {
    if (!useAuthStore.getState().auth.session) return
    await toSignIn(currentHref())
    useAuthStore.getState().auth.reset()
    clearCache()
  }
}
