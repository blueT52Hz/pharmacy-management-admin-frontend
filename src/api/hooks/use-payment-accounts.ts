import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  activePaymentAccountSchema,
  bankTransactionSchema,
  bePageSchema,
  paymentAccountSchema,
  type PaymentAccountInput,
} from '@/api/contract'
import { api } from '@/api/client'

const KEY = ['payment-accounts']
const TXN_KEY = ['bank-transactions']
const PATH = '/payment-accounts'

/** Tài khoản đang bật cho màn bán hàng (quyền `order:pay`). */
export function useActivePaymentAccounts(enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, 'active'],
    enabled,
    queryFn: async () => z.array(activePaymentAccountSchema).parse((await api.get(`${PATH}/active`)).data),
  })
}

export function usePaymentAccounts(enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, 'all'],
    enabled,
    queryFn: async () => z.array(paymentAccountSchema).parse((await api.get(PATH)).data),
  })
}

export function useSavePaymentAccount() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: Partial<PaymentAccountInput> }) =>
      paymentAccountSchema.parse((id ? await api.patch(`${PATH}/${id}`, input) : await api.post(PATH, input)).data),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
    // Màn hình gọi tự báo lỗi.
    onError: () => {},
  })
}

export function useDeletePaymentAccount() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => void (await api.delete(`${PATH}/${id}`)),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
}

/** Giao dịch ngân hàng chưa khớp đơn (20 dòng mới nhất). */
export function useUnmatchedBankTransactions(enabled: boolean) {
  return useQuery({
    queryKey: [...TXN_KEY, 'UNMATCHED'],
    enabled,
    queryFn: async () =>
      bePageSchema(bankTransactionSchema).parse(
        (await api.get('/bank-transactions', { params: { status: 'UNMATCHED', page: 1, limit: 20 } })).data
      ),
  })
}

export function useResolveBankTransaction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, note }: { id: string; note?: string }) =>
      void (await api.patch(`/bank-transactions/${id}/resolve`, { note })),
    onSuccess: () => qc.invalidateQueries({ queryKey: TXN_KEY }),
  })
}
