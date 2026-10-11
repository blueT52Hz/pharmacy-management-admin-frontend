import { useMutation } from '@tanstack/react-query'
import {
  checkInteractionsResponseSchema,
  type CheckInteractionsRequest,
  type CheckInteractionsResponse,
  type VerifyPasswordInput,
} from '@/api/contract'
import { api } from '@/api/client'

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

/**
 * Kiểm tra tương tác. Dùng useMutation (không useQuery): POST có body và màn
 * hình tự quyết thời điểm gọi (debounce). Cũng vì thế `patient` — dữ liệu sức
 * khoẻ — không bao giờ nằm trong queryKey hay bị cache.
 */
export function useCheckInteractions() {
  return useMutation<CheckInteractionsResponse, Error, CheckInteractionsRequest>({
    mutationFn: async (input) =>
      checkInteractionsResponseSchema.parse(
        (await api.post('/ai/drug-interactions', input)).data
      ),
    onError: handledByCaller,
  })
}

/** Nhập lại mật khẩu trước khi ghi đè cảnh báo major. Sai mật khẩu → 401 INVALID_PASSWORD. */
export function useVerifyPassword() {
  return useMutation<void, Error, VerifyPasswordInput>({
    mutationFn: async (input) => {
      await api.post('/auth/verify-password', input)
    },
    onError: handledByCaller,
  })
}
