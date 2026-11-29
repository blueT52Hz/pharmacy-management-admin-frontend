import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { dqgSettingsSchema, type UpdateDqgSettingsInput } from '@/api/contract'
import { api } from '@/api/client'

const KEY = ['dqg-settings']
const PATH = '/system-settings/dqg'

/** Cấu hình liên thông CSDL Dược. Khoá bí mật không được trả về, chỉ có cờ đã cấu hình. */
export function useDqgSettings() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => dqgSettingsSchema.parse((await api.get(PATH)).data),
  })
}

export function useUpdateDqgSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: UpdateDqgSettingsInput) =>
      dqgSettingsSchema.parse((await api.patch(PATH, input)).data),
    onSuccess: (saved) => qc.setQueryData(KEY, saved),
    // Màn hình gọi tự báo lỗi.
    onError: () => {},
  })
}
