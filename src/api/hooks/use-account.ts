import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { authSessionSchema } from '@/api/contract'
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

/** Danh sách thiết bị đang đăng nhập của chính mình. */
export const authSessionsKey = ['auth', 'sessions'] as const

/**
 * Đăng xuất mọi thiết bị: thu hồi toàn bộ phiên của chính mình. Danh sách thiết bị chỉ đánh dấu cũ, KHÔNG tải lại
 * ngay: phiên này cũng vừa bị thu hồi, tải lại chỉ dính 401 trước khi caller kết thúc phiên.
 */
export function useLogoutAll() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => (await api.post('/auth/logout-all')).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: authSessionsKey, refetchType: 'none' }),
    onError: handledByCaller,
  })
}

/** `GET /auth/sessions` — phiên hiện tại đứng đầu, rồi theo hoạt động gần nhất (BE sắp sẵn). */
export function useAuthSessions() {
  return useQuery({
    queryKey: authSessionsKey,
    queryFn: async () => z.array(authSessionSchema).parse((await api.get('/auth/sessions')).data),
  })
}

/**
 * `DELETE /auth/sessions/:sid` — đăng xuất một thiết bị. Phiên không còn / không thuộc mình → 404
 * SESSION_NOT_FOUND; caller báo lỗi. Xong (thành công hay lỗi) đều tải lại danh sách — trừ khi vừa đăng xuất CHÍNH
 * thiết bị này (phiên đã chết, caller kết thúc phiên; tải lại chỉ dính 401).
 */
export function useRevokeAuthSession() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ sid }: { sid: string; current: boolean }) =>
      (await api.delete(`/auth/sessions/${encodeURIComponent(sid)}`)).data,
    onError: handledByCaller,
    onSettled: (_data, _error, { current }) =>
      qc.invalidateQueries({ queryKey: authSessionsKey, refetchType: current ? 'none' : 'active' }),
  })
}
