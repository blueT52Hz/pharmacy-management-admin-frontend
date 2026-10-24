import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  bePageSchema, drugCategorySchema, type DrugCategory, type DrugCategoryPayload,
} from '@/api/contract'
import { api } from '@/api/client'
import { refreshMockCatalog } from './refresh-mock-catalog'

const KEY = ['drug-categories']
const pageSchema = bePageSchema(drugCategorySchema)

/** Toàn bộ nhóm (tối đa 100, đủ cho cây danh mục) — cây dựng ở client. */
export function useDrugCategories() {
  return useQuery<DrugCategory[]>({
    queryKey: KEY,
    staleTime: 5 * 60 * 1000,
    // Sắp ở client (thứ tự rồi tên) — không phụ thuộc danh sách cột sort BE cho phép.
    queryFn: async () =>
      pageSchema
        .parse((await api.get('/category', { params: { limit: 100 } })).data)
        .hits.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'vi')),
  })
}

function useInvalidate() {
  const qc = useQueryClient()
  return async () => {
    await refreshMockCatalog('category')
    await Promise.all([KEY, ['drugs']].map((queryKey) => qc.invalidateQueries({ queryKey })))
  }
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

export function useCreateDrugCategory() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: DrugCategoryPayload) =>
      drugCategorySchema.parse((await api.post('/category', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** PATCH: chỉ gửi trường đã đổi (BE từ chối body rỗng). */
export function useUpdateDrugCategory() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: DrugCategoryPayload }) =>
      drugCategorySchema.parse((await api.patch(`/category/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** Xoá mềm — BE trả 1602 khi còn nhóm con hoặc còn hàng hoá thuộc nhóm. */
export function useDeleteDrugCategory() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/category/${id}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
