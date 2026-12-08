import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  orderGuidanceStateSchema,
  publicGuidanceViewSchema,
  saveOrderGuidanceResultSchema,
  type GuidanceContent,
} from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'

const KEY = ['order-guidance']

/** Hướng dẫn dùng thuốc (QR) chỉ có ở BE thật. */
const isBe = () => isRealDomain('sales-order')

/** Bản đã duyệt hoặc nháp dựng mới của một đơn đã thu tiền (`GET /order/:id/guidance`). */
export function useOrderGuidance(orderId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, orderId],
    enabled: enabled && Boolean(orderId) && isBe(),
    // Mỗi lần mở hộp thoại in dựng lại nháp từ dữ liệu thuốc mới nhất (gcTime 0), nhưng KHÔNG tự tải lại khi đang mở:
    // tải lại sẽ ghi đè phần nhân viên đang sửa.
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async () => orderGuidanceStateSchema.parse((await api.get(`/order/${orderId}/guidance`)).data),
  })
}

/** Lưu bản duyệt + bật/tắt QR (`PUT /order/:id/guidance`). Lần bật đầu tiên BE sinh `publicToken`. */
export function useSaveOrderGuidance() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { orderId: string; content: GuidanceContent; qrEnabled: boolean }) =>
      saveOrderGuidanceResultSchema.parse(
        (await api.put(`/order/${input.orderId}/guidance`, { content: input.content, qrEnabled: input.qrEnabled })).data
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
}

/** Trang khách quét QR (`GET /public/guidance/:token`, không đăng nhập). Token sai / QR đã tắt -> lỗi, không thử lại. */
export function usePublicGuidance(token: string) {
  return useQuery({
    queryKey: [...KEY, 'public', token],
    retry: false,
    staleTime: 0,
    queryFn: async () => publicGuidanceViewSchema.parse((await api.get(`/public/guidance/${token}`)).data),
  })
}
