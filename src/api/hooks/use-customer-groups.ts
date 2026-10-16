import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { customerGroupSchema, type CreateCustomerGroupInput, type CustomerGroup } from '@/api/contract'
import { api } from '@/api/client'

const KEY = ['customer-groups']

export function useCustomerGroups() {
  return useQuery<CustomerGroup[]>({
    queryKey: KEY,
    queryFn: async () => z.array(customerGroupSchema).parse((await api.get('/customer-groups')).data),
  })
}

/** Đổi/xoá nhóm làm đổi groupName/groupId của KH → làm mới cả danh sách KH. */
function useInvalidate() {
  const qc = useQueryClient()
  return () =>
    Promise.all([qc.invalidateQueries({ queryKey: KEY }), qc.invalidateQueries({ queryKey: ['customers'] })])
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

export function useCreateCustomerGroup() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: CreateCustomerGroupInput) =>
      customerGroupSchema.parse((await api.post('/customer-groups', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateCustomerGroup() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: CreateCustomerGroupInput }) =>
      customerGroupSchema.parse((await api.put(`/customer-groups/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useDeleteCustomerGroup() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/customer-groups/${id}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
