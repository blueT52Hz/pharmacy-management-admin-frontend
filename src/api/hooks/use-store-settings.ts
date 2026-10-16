import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  NO_REQUIRED_CUSTOMER_FIELDS, storeSettingsSchema, type StoreSettings, type UpdateStoreSettingsInput,
} from '@/api/contract'
import { api } from '@/api/client'

const KEY = ['store-settings']
const DEFAULTS: StoreSettings = {
  trackLotsEnabled: true,
  purchaseExpenseEnabled: false,
  customerByBranch: false,
  customerRequiredFields: NO_REQUIRED_CUSTOMER_FIELDS,
}

/** Thiết lập cửa hàng. Chưa tải xong → dùng mặc định (bật theo lô) để form không nhảy. */
export function useStoreSettings() {
  const q = useQuery({
    queryKey: KEY,
    staleTime: 5 * 60_000,
    queryFn: async () => storeSettingsSchema.parse((await api.get('/store-settings')).data),
  })
  return { ...q, settings: q.data ?? DEFAULTS }
}

export function useUpdateStoreSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: UpdateStoreSettingsInput) =>
      storeSettingsSchema.parse((await api.put('/store-settings', input)).data),
    onSuccess: (saved) => {
      qc.setQueryData(KEY, saved)
      // Thiết lập KH đổi phạm vi danh sách KH / ô chọn ở POS.
      void qc.invalidateQueries({ queryKey: ['customers'] })
    },
  })
}
