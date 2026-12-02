import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { customerGroupSchema, type CreateCustomerGroupInput, type CustomerGroup } from '@/api/contract'
import {
  beCustomerGroupSchema, toBeCustomerGroupCreate, toBeCustomerGroupUpdate, toFeCustomerGroup,
} from '@/api/adapters/be-customer-group-adapter'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import { useBranchStore } from '@/stores/branch-store'

const KEY = ['customer-groups']

/**
 * Chế độ BE: nhóm KH thuộc TỪNG chi nhánh (`/customer-group`), nên luôn làm việc với chi nhánh đang chọn
 * (nhân viên chi nhánh bị khoá vào chi nhánh mình). Mock: `/customer-groups` (một danh sách chung).
 */
export function useCustomerGroups(viewBranch?: string) {
  const working = useBranchStore((s) => s.selectedBranchId) ?? undefined
  // `viewBranch` = branchId trên URL danh sách: id = chi nhánh đang xem, 'all' = mọi chi nhánh, trống = chi nhánh làm việc.
  const branchId = viewBranch === 'all' ? undefined : (viewBranch ?? working)
  return useQuery<CustomerGroup[]>({
    queryKey: [...KEY, branchId ?? ''],
    queryFn: async () =>
      isRealDomain('customer')
        ? z.array(beCustomerGroupSchema).parse((await api.get('/customer-group', { params: { branchId } })).data).map(toFeCustomerGroup)
        : z.array(customerGroupSchema).parse((await api.get('/customer-groups')).data),
  })
}

/** Đổi/xoá nhóm làm đổi groupName/groupId của KH -> làm mới cả danh sách KH. */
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
      isRealDomain('customer')
        ? toFeCustomerGroup(beCustomerGroupSchema.parse(
            (await api.post('/customer-group', toBeCustomerGroupCreate(input, useBranchStore.getState().selectedBranchId ?? undefined))).data
          ))
        : customerGroupSchema.parse((await api.post('/customer-groups', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateCustomerGroup() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: CreateCustomerGroupInput }) =>
      isRealDomain('customer')
        ? toFeCustomerGroup(beCustomerGroupSchema.parse((await api.put(`/customer-group/${id}`, toBeCustomerGroupUpdate(input))).data))
        : customerGroupSchema.parse((await api.put(`/customer-groups/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useDeleteCustomerGroup() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(isRealDomain('customer') ? `/customer-group/${id}` : `/customer-groups/${id}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
