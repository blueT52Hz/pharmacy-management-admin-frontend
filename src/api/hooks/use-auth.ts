import { useMutation } from '@tanstack/react-query'
import {
  loginResponseSchema, sessionSchema,
  type LoginRequest, type Session,
} from '@/api/contract'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth-store'

export function useLogin() {
  const { setSession, setTokens } = useAuthStore((s) => s.auth)

  return useMutation({
    mutationFn: async (payload: LoginRequest) => {
      const { data } = await api.post('/auth/login', payload)
      // Validate bằng chính contract: response lệch hợp đồng phải nổ ngay,
      // không âm thầm chảy vào UI.
      return loginResponseSchema.parse(data)
    },
    onSuccess: (data) => {
      setTokens(data.accessToken, data.refreshToken)
      setSession(data.session)
    },
  })
}

export async function fetchSession(): Promise<Session> {
  const { data } = await api.get('/auth/me')
  return sessionSchema.parse(data)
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
