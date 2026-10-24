import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { supplierGroupSchema, type CreateSupplierGroupInput, type SupplierGroup } from '@/api/contract'
import {
  beSupplierGroupSchema,
  toBeSupplierGroupCreate,
  toBeSupplierGroupPatch,
  toFeSupplierGroup,
} from '@/api/adapters/be-supplier-group-adapter'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'

const KEY = ['supplier-groups']

/** Chế độ BE: `/supplier-group` (không phân trang, xếp theo tên). Mock: `/supplier-groups`. */
export function useSupplierGroups() {
  return useQuery<SupplierGroup[]>({
    queryKey: KEY,
    queryFn: async () =>
      isRealDomain('supplier')
        ? z.array(beSupplierGroupSchema).parse((await api.get('/supplier-group')).data).map(toFeSupplierGroup)
        : z.array(supplierGroupSchema).parse((await api.get('/supplier-groups')).data),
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
      isRealDomain('supplier')
        ? toFeSupplierGroup(beSupplierGroupSchema.parse((await api.post('/supplier-group', toBeSupplierGroupCreate(input))).data))
        : supplierGroupSchema.parse((await api.post('/supplier-groups', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateSupplierGroup() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: CreateSupplierGroupInput }) =>
      isRealDomain('supplier')
        ? toFeSupplierGroup(beSupplierGroupSchema.parse((await api.patch(`/supplier-group/${id}`, toBeSupplierGroupPatch(input))).data))
        : supplierGroupSchema.parse((await api.put(`/supplier-groups/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useDeleteSupplierGroup() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(isRealDomain('supplier') ? `/supplier-group/${id}` : `/supplier-groups/${id}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
