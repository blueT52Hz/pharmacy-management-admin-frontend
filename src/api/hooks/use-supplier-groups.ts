import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { supplierGroupSchema, type CreateSupplierGroupInput, type SupplierGroup } from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'

const KEY = ['supplier-groups']

export function useSupplierGroups() {
  return useQuery<SupplierGroup[]>({
    queryKey: KEY,
    // BE chưa có nhóm NCC (đợt 4): chế độ `supplier` thật không gọi handler mock nhóm — dữ liệu sẽ không khớp NCC BE.
    enabled: !isRealDomain('supplier'),
    queryFn: async () => z.array(supplierGroupSchema).parse((await api.get('/supplier-groups')).data),
  })
}

/** Đổi/xoá nhóm làm đổi groupName/groupId của NCC → làm mới cả danh sách NCC. */
function useInvalidate() {
  const qc = useQueryClient()
  return () =>
    Promise.all([qc.invalidateQueries({ queryKey: KEY }), qc.invalidateQueries({ queryKey: ['suppliers'] })])
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

export function useCreateSupplierGroup() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: CreateSupplierGroupInput) =>
      supplierGroupSchema.parse((await api.post('/supplier-groups', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateSupplierGroup() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: CreateSupplierGroupInput }) =>
      supplierGroupSchema.parse((await api.put(`/supplier-groups/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useDeleteSupplierGroup() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/supplier-groups/${id}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
