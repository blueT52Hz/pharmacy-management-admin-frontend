import { useMutation } from '@tanstack/react-query'
import { loginResponseSchema, type LoginRequest, type Session } from '@/api/contract'
import { toSession } from '@/api/adapters/be-session-adapter'
import { api, setAccessToken } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import { useSessionNoticeStore } from '@/api/session-revoked'
import { useAuthStore } from '@/stores/auth-store'

/** Lỗi khi tài khoản đăng nhập được nhưng vai trò không dùng trang quản trị (CUSTOMER). */
export class NoAdminAccessError extends Error {
  constructor() {
    super('Tài khoản không có quyền truy cập trang quản trị')
  }
}

export function useLogin() {
  const { setSession, reset } = useAuthStore((s) => s.auth)

  return useMutation({
    mutationFn: async (payload: LoginRequest) => {
      const { data } = await api.post('/auth/login', payload)
      // Validate bằng chính contract: response lệch hợp đồng phải nổ ngay,
      // không âm thầm chảy vào UI.
      setAccessToken(loginResponseSchema.parse(data).accessToken)
      try {
        return await fetchSession()
      } catch (e) {
        // Vai trò không dùng trang quản trị: thu hồi luôn phiên BE, nếu không mỗi lần vào app lại refresh rồi bị đá ra.
        if (e instanceof NoAdminAccessError) await logoutOnServer()
        reset()
        throw e
      }
    },
    onSuccess: (session) => {
      setSession(session)
      // Đã đăng nhập lại: bỏ câu báo "bị đăng xuất vì..." của phiên trước.
      useSessionNoticeStore.getState().clear()
    },
    // Form đăng nhập tự hiện lỗi ở ô mật khẩu — tắt toast chung để không báo hai lần.
    onError: () => {},
  })
}

/** Session = `/auth/me` + `/permission/me`. Vai trò không có phạm vi chi nhánh thì không vào app. */
export async function fetchSession(): Promise<Session> {
  const [me, perm] = await Promise.all([api.get('/auth/me'), api.get('/permission/me')])
  const session = toSession(me.data, perm.data)
  if (session.branchScope === 'NONE') throw new NoAdminAccessError()
  // Domain `product` thật: nạp danh mục BE vào store mock cho các màn còn mock. F6: KHÔNG chờ — vào app ngay,
  // request tới handler mock tự chờ ở cổng MSW tới khi nạp xong (màn hiện khung chờ, không dùng dữ liệu seed).
  // Import lười để bundle không kéo mocks/ khi tắt.
  if (isRealDomain('product')) {
    const { ensureCatalogBridge } = await import('@/mocks/bridge/catalog-bridge')
    void ensureCatalogBridge(session)
  }
  return session
}

/**
 * Nạp lại session sau khi sửa user/role: quyền của CHÍNH người đang thao tác
 * có thể vừa đổi. Lỗi thì bỏ qua — beforeLoad lần điều hướng sau sẽ xử lý.
 */
export async function refreshSession(): Promise<void> {
  try {
    useAuthStore.getState().auth.setSession(await fetchSession())
  } catch {
    /* giữ session cũ */
  }
}

/**
 * Thu hồi phiên ở server (BE xoá cookie refresh). Logout cần access token còn hạn: để interceptor
 * refresh rồi gửi lại khi gặp 401, nếu không phiên + cookie vẫn sống và F5 tự đăng nhập lại.
 * Lỗi (mạng, refresh hỏng) vẫn đăng xuất phía client.
 */
export async function logoutOnServer(): Promise<void> {
  try {
    await api.post('/auth/logout', {})
  } catch {
    /* phiên có thể đã hết hạn — không chặn đăng xuất */
  }
}
