import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { customerAddressSchema, type CreateCustomerAddressInput } from '@/api/contract'
import {
  beCustomerAddressSchema, toBeCustomerAddressBody, toFeCustomerAddress,
} from '@/api/adapters/be-customer-address-adapter'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'

/** Địa chỉ nằm dưới tiền tố ['customers'] - ghi xong làm mới cả danh sách KH. */
const keyOf = (customerId: string) => ['customers', customerId, 'addresses']

/** Chế độ BE: `/customer/:id/address`, `/customer-address/:id` (số ít). Mock: `/customers/:id/addresses`. */
export function useCustomerAddresses(customerId: string) {
  return useQuery({
    queryKey: keyOf(customerId),
    queryFn: async () =>
      isRealDomain('customer')
        ? z.array(beCustomerAddressSchema).parse((await api.get(`/customer/${customerId}/address`)).data).map(toFeCustomerAddress)
        : z.array(customerAddressSchema).parse((await api.get(`/customers/${customerId}/addresses`)).data),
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
      isRealDomain('customer')
        ? toFeCustomerAddress(beCustomerAddressSchema.parse(
            (await api.post(`/customer/${customerId}/address`, toBeCustomerAddressBody(input))).data
          ))
        : customerAddressSchema.parse((await api.post(`/customers/${customerId}/addresses`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateCustomerAddress() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: CreateCustomerAddressInput }) =>
      isRealDomain('customer')
        ? toFeCustomerAddress(beCustomerAddressSchema.parse(
            (await api.put(`/customer-address/${id}`, toBeCustomerAddressBody(input))).data
          ))
        : customerAddressSchema.parse((await api.put(`/customer-addresses/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useDeleteCustomerAddress() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(isRealDomain('customer') ? `/customer-address/${id}` : `/customer-addresses/${id}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
