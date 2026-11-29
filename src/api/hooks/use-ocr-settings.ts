import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ocrSettingsSchema, type UpdateOcrSettingsInput } from '@/api/contract'
import { api } from '@/api/client'

const KEY = ['ocr-settings']
const PATH = '/system-settings/ocr'

/** Cấu hình OCR đang dùng. API key không bao giờ được trả về, chỉ có cờ đã cấu hình. */
export function useOcrSettings() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => ocrSettingsSchema.parse((await api.get(PATH)).data),
  })
}

export function useUpdateOcrSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: UpdateOcrSettingsInput) =>
      ocrSettingsSchema.parse((await api.patch(PATH, input)).data),
    // Biến của mutation chứa API key vừa nhập: không giữ lại trong cache sau khi xong.
    gcTime: 0,
    onSuccess: (saved) => qc.setQueryData(KEY, saved),
    // Thay xử lý lỗi chung (ở dev in cả request, gồm API key, ra console): màn hình gọi tự báo lỗi.
    onError: () => {},
  })
}
