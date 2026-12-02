import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { aiSettingsSchema, type UpdateAiSettingsInput } from '@/api/contract'
import { api } from '@/api/client'

const KEY = ['ai-settings']
const PATH = '/system-settings/ai'

/** Cấu hình AI tóm tắt đang dùng. API key không bao giờ được trả về, chỉ có cờ đã cấu hình. */
export function useAiSettings() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => aiSettingsSchema.parse((await api.get(PATH)).data),
  })
}

export function useUpdateAiSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: UpdateAiSettingsInput) =>
      aiSettingsSchema.parse((await api.patch(PATH, input)).data),
    // Biến của mutation chứa API key vừa nhập: không giữ lại trong cache sau khi xong.
    gcTime: 0,
    onSuccess: (saved) => qc.setQueryData(KEY, saved),
    // Thay xử lý lỗi chung (ở dev in cả request, gồm API key, ra console): màn hình gọi tự báo lỗi.
    onError: () => {},
  })
}
