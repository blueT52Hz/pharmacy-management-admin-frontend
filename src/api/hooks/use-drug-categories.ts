import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  drugCategorySchema, drugCategoryWithCountSchema,
  type CreateDrugCategoryInput, type DrugCategoryWithCount,
} from '@/api/contract'
import { api } from '@/api/client'

const KEY = ['drug-categories']

export function useDrugCategories() {
  return useQuery<DrugCategoryWithCount[]>({
    queryKey: KEY,
    staleTime: 5 * 60 * 1000,
    queryFn: async () =>
      z.array(drugCategoryWithCountSchema).parse((await api.get('/drug-categories')).data),
  })
}

function useInvalidate() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: KEY })
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

export function useCreateDrugCategory() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: CreateDrugCategoryInput) =>
      drugCategorySchema.parse((await api.post('/drug-categories', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateDrugCategory() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: CreateDrugCategoryInput }) =>
      drugCategorySchema.parse((await api.put(`/drug-categories/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** Xoá cứng — handler trả 204, hoặc 409 DELETE_BLOCKED khi còn thuốc. */
export function useDeleteDrugCategory() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/drug-categories/${id}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
