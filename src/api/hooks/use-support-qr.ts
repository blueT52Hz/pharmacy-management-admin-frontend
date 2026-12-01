import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { api, BASE_URL } from '@/api/client'
import defaultQr from '@/assets/custom/zalo-support-qr.jpeg'

/**
 * Ảnh QR Zalo của trang "Góp ý / Báo lỗi". Quản trị toàn hệ thống đổi ở Cài đặt → Hỗ trợ; BE lưu một tệp ở
 * `data/support-qr/` (đổi ảnh thì xoá ảnh cũ). Chưa có ảnh tuỳ chỉnh → dùng ảnh mặc định đóng gói sẵn.
 * Thông tin + ảnh là route CÔNG KHAI của BE nên `<img src>` dùng thẳng URL, không cần Bearer.
 */
export const supportQrInfoSchema = z.object({ hasCustom: z.boolean(), updatedAt: z.string().nullable() })
export type SupportQrInfo = z.infer<typeof supportQrInfoSchema>

export const SUPPORT_QR_MAX_BYTES = 2 * 1024 * 1024
export const SUPPORT_QR_TYPES = ['image/png', 'image/jpeg', 'image/webp']

const KEY = ['support-qr'] as const

/** URL ảnh đang dùng. `?v=` theo thời điểm đổi để trình duyệt không giữ ảnh cũ. */
export function supportQrSrc(info: SupportQrInfo | undefined): string {
  if (!info?.hasCustom) return defaultQr
  return `${BASE_URL}/support-qr/image?v=${encodeURIComponent(info.updatedAt ?? '')}`
}

export function useSupportQr() {
  return useQuery({
    queryKey: KEY,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => supportQrInfoSchema.parse((await api.get('/support-qr', { signal })).data),
  })
}

/** Lỗi lưu/xoá do nơi gọi hiển thị. */
export function useReplaceSupportQr() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (dataUrl: string) => supportQrInfoSchema.parse((await api.put('/support-qr', { dataUrl })).data),
    onSuccess: (info) => qc.setQueryData(KEY, info),
    onError: () => {},
  })
}

export function useRemoveSupportQr() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => supportQrInfoSchema.parse((await api.delete('/support-qr')).data),
    onSuccess: (info) => qc.setQueryData(KEY, info),
    onError: () => {},
  })
}
