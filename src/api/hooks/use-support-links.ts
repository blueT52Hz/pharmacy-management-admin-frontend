import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'

/**
 * Kênh hỗ trợ của trang "Góp ý / Báo lỗi" (Zalo / Facebook kỹ thuật viên…). BE chỉ lưu nhãn + link; mã QR do FE
 * vẽ từ link nên cùng link luôn ra cùng mã. Quản trị toàn hệ thống đổi ở Cài đặt → Hỗ trợ.
 */
export const supportLinkSchema = z.object({
  id: z.string(),
  label: z.string(),
  url: z.string(),
})
export type SupportLink = z.infer<typeof supportLinkSchema>
export type SupportLinkInput = Pick<SupportLink, 'label' | 'url'>

export const MAX_SUPPORT_LINKS = 6
export const MAX_SUPPORT_LABEL = 50
export const MAX_SUPPORT_URL = 2048

const KEY = ['support-links'] as const

/** Trả về thông báo lỗi nếu link không hợp lệ, null nếu ổn. Khớp luật của BE (http/https có host). */
export function validateSupportUrl(raw: string): string | null {
  const url = raw.trim()
  if (!url) return 'Nhập link'
  if (url.length > MAX_SUPPORT_URL)
    return `Link tối đa ${MAX_SUPPORT_URL} ký tự`
  try {
    const u = new URL(url)
    if ((u.protocol !== 'http:' && u.protocol !== 'https:') || !u.hostname)
      return 'Link phải bắt đầu bằng http:// hoặc https://'
  } catch {
    return 'Link không hợp lệ (vd: https://zalo.me/0123456789)'
  }
  return null
}

export function useSupportLinks() {
  return useQuery({
    queryKey: KEY,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) =>
      z
        .array(supportLinkSchema)
        .parse((await api.get('/support-links', { signal })).data),
  })
}

/** Lưu cả danh sách. Lỗi do nơi gọi hiển thị. */
export function useReplaceSupportLinks() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (items: SupportLinkInput[]) =>
      z
        .array(supportLinkSchema)
        .parse((await api.put('/support-links', { items })).data),
    onSuccess: (links) => qc.setQueryData(KEY, links),
    onError: () => {},
  })
}
