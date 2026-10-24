import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  bePageSchema, manufacturerSchema, type BePage, type CreateManufacturerInput, type Manufacturer,
  type ManufacturerListQuery, type UpdateManufacturerInput,
} from '@/api/contract'
import { api } from '@/api/client'
import { refreshMockCatalog } from './refresh-mock-catalog'
import { handledByCaller } from './use-rbac-invalidate'

const pageSchema = bePageSchema(manufacturerSchema)

const fetchManufacturerPage = async (params: Record<string, unknown>): Promise<BePage<Manufacturer>> =>
  pageSchema.parse((await api.get('/manufacturer', { params })).data)

/** Mọi nhà sản xuất (tối đa 100, đủ mọi trạng thái) — nơi dùng tự lọc ACTIVE khi cần. */
export function useManufacturers() {
  return useQuery<Manufacturer[]>({
    queryKey: ['manufacturers'],
    // Danh mục này ít đổi — giữ lâu để đỡ gọi lại.
    staleTime: 5 * 60 * 1000,
    queryFn: async () => (await fetchManufacturerPage({ limit: 100 })).hits,
  })
}

/** Bảng Nhà sản xuất: phân trang/lọc/tìm phía server. */
export function useManufacturersPage(query: ManufacturerListQuery) {
  return useQuery({
    queryKey: ['manufacturers', 'page', query],
    placeholderData: keepPreviousData,
    queryFn: () => fetchManufacturerPage(query),
  })
}

function useInvalidateManufacturers() {
  const qc = useQueryClient()
  return async () => {
    await refreshMockCatalog('manufacturer')
    await qc.invalidateQueries({ queryKey: ['manufacturers'] })
  }
}

export function useCreateManufacturer() {
  const invalidate = useInvalidateManufacturers()
  return useMutation({
    mutationFn: async (input: CreateManufacturerInput) =>
      manufacturerSchema.parse((await api.post('/manufacturer', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** Sửa thông tin; ngừng/kích hoạt cũng đi đường này với `{ status }`. */
export function useUpdateManufacturer() {
  const invalidate = useInvalidateManufacturers()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdateManufacturerInput }) =>
      manufacturerSchema.parse((await api.patch(`/manufacturer/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useDeleteManufacturer() {
  const invalidate = useInvalidateManufacturers()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/manufacturer/${id}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
