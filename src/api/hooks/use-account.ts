import { useMutation } from '@tanstack/react-query'
import { api } from '@/api/client'
import { handledByCaller } from './use-rbac-invalidate'

/**
 * Đổi mật khẩu: BE thu hồi mọi phiên khi thành công. Sai mật khẩu hiện tại trả 1100 (401,
 * INVALID_CREDENTIALS) — interceptor không refresh với mã này, caller gắn lỗi vào ô nhập.
 */
export function useChangePassword() {
  return useMutation({
    mutationFn: async (input: { currentPassword: string; newPassword: string }) =>
      (await api.post('/auth/change-password', input)).data,
    onError: handledByCaller,
  })
}

/** Đăng xuất mọi thiết bị: thu hồi toàn bộ phiên của chính mình. */
export function useLogoutAll() {
  return useMutation({
    mutationFn: async () => (await api.post('/auth/logout-all')).data,
    onError: handledByCaller,
  })
}
