import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  customerSchema, type CreateCustomerInput, type Customer,
} from '@/api/contract'
import { api } from '@/api/client'

const KEY = ['customers']

export function useCustomers(q?: string) {
  return useQuery<Customer[]>({
    queryKey: [...KEY, q ?? ''],
    queryFn: async () =>
      z.array(customerSchema).parse((await api.get('/customers', { params: { q } })).data),
  })
}

function useInvalidate() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: KEY })
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

export function useCreateCustomer() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: CreateCustomerInput) =>
      customerSchema.parse((await api.post('/customers', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateCustomer() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: CreateCustomerInput }) =>
      customerSchema.parse((await api.put(`/customers/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useDeactivateCustomer() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/customers/${id}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
