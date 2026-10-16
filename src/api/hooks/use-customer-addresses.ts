import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { customerAddressSchema, type CreateCustomerAddressInput } from '@/api/contract'
import { api } from '@/api/client'

/** Địa chỉ nằm dưới tiền tố ['customers'] — lọc "Khu vực giao hàng" phụ thuộc địa chỉ nên ghi xong làm mới cả danh sách KH. */
const keyOf = (customerId: string) => ['customers', customerId, 'addresses']

export function useCustomerAddresses(customerId: string) {
  return useQuery({
    queryKey: keyOf(customerId),
    queryFn: async () =>
      z.array(customerAddressSchema).parse((await api.get(`/customers/${customerId}/addresses`)).data),
  })
}

function useInvalidate() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['customers'] })
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

export function useCreateCustomerAddress(customerId: string) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: CreateCustomerAddressInput) =>
      customerAddressSchema.parse((await api.post(`/customers/${customerId}/addresses`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateCustomerAddress() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: CreateCustomerAddressInput }) =>
      customerAddressSchema.parse((await api.put(`/customer-addresses/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useDeleteCustomerAddress() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/customer-addresses/${id}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
