import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { purchaseExpenseTypeSchema, type PurchaseExpenseTypeInput } from '@/api/contract'
import { api } from '@/api/client'

const KEY = ['purchase-expense-types']
// Caller tự xử lý lỗi nên tắt toast toàn cục.
const handledByCaller = () => {}

export function usePurchaseExpenseTypes() {
  return useQuery({
    queryKey: KEY,
    staleTime: 60_000,
    queryFn: async () => z.array(purchaseExpenseTypeSchema).parse((await api.get('/purchase-expense-types')).data),
  })
}

function useMut<T>(fn: (v: T) => Promise<unknown>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: KEY }), onError: handledByCaller })
}

export const useSavePurchaseExpenseType = () =>
  useMut(async ({ id, input }: { id?: string; input: PurchaseExpenseTypeInput }) =>
    purchaseExpenseTypeSchema.parse(
      (id ? await api.put(`/purchase-expense-types/${id}`, input) : await api.post('/purchase-expense-types', input)).data
    )
  )
export const useTogglePurchaseExpenseType = () =>
  useMut(async (id: string) => purchaseExpenseTypeSchema.parse((await api.post(`/purchase-expense-types/${id}/toggle-active`)).data))
export const useDeletePurchaseExpenseType = () => useMut(async (id: string) => api.delete(`/purchase-expense-types/${id}`))
