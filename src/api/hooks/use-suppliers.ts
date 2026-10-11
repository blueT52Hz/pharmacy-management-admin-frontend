import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  supplierSchema, type CreateSupplierInput, type Supplier,
} from '@/api/contract'
import { api } from '@/api/client'

const KEY = ['suppliers']

export function useSuppliers(q?: string) {
  return useQuery<Supplier[]>({
    queryKey: [...KEY, q ?? ''],
    queryFn: async () =>
      z.array(supplierSchema).parse((await api.get('/suppliers', { params: { q } })).data),
  })
}

function useInvalidate() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: KEY })
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

export function useCreateSupplier() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: CreateSupplierInput) =>
      supplierSchema.parse((await api.post('/suppliers', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateSupplier() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: CreateSupplierInput }) =>
      supplierSchema.parse((await api.put(`/suppliers/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useDeactivateSupplier() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/suppliers/${id}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
