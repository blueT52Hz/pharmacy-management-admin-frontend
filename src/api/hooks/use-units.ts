import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  bePageSchema, unitSchema, type BePage, type CreateUnitInput, type Unit, type UnitListQuery,
  type UpdateUnitInput,
} from '@/api/contract'
import { api } from '@/api/client'
import { refreshMockCatalog } from './refresh-mock-catalog'
import { handledByCaller } from './use-rbac-invalidate'

const pageSchema = bePageSchema(unitSchema)

const fetchUnitPage = async (params: Record<string, unknown>): Promise<BePage<Unit>> =>
  pageSchema.parse((await api.get('/unit', { params })).data)

/** Mọi đơn vị (tối đa 100) — dùng cho ô chọn và tra tên đơn vị theo id ở các màn khác. */
export function useUnits() {
  return useQuery<Unit[]>({
    queryKey: ['units'],
    // Danh mục đơn vị gần như không đổi — giữ lâu để đỡ gọi lại.
    staleTime: 5 * 60 * 1000,
    queryFn: async () => (await fetchUnitPage({ limit: 100 })).hits,
  })
}

/** Bảng Đơn vị tính: phân trang/tìm phía server. */
export function useUnitsPage(query: UnitListQuery) {
  return useQuery({
    queryKey: ['units', 'page', query],
    placeholderData: keepPreviousData,
    queryFn: () => fetchUnitPage(query),
  })
}

function useInvalidateUnits() {
  const qc = useQueryClient()
  return async () => {
    await refreshMockCatalog('unit')
    await Promise.all(['units', 'drugs'].map((k) => qc.invalidateQueries({ queryKey: [k] })))
  }
}

export function useCreateUnit() {
  const invalidate = useInvalidateUnits()
  return useMutation({
    mutationFn: async (input: CreateUnitInput) => unitSchema.parse((await api.post('/unit', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateUnit() {
  const invalidate = useInvalidateUnits()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdateUnitInput }) =>
      unitSchema.parse((await api.patch(`/unit/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useDeleteUnit() {
  const invalidate = useInvalidateUnits()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/unit/${id}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
