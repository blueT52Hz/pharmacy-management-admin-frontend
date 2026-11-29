import { z } from 'zod'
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

const nationalUnitSchema = z.object({
  code: z.string(),
  name: z.string(),
  isActive: z.boolean().default(true),
  syncedAt: z.string().nullish(),
  mappedUnits: z.array(z.object({ id: z.string(), name: z.string() })).default([]),
  drugCount: z.number().default(0),
})
export type NationalUnit = z.infer<typeof nationalUnitSchema>

const unitSuggestionSchema = z.object({
  unitId: z.string(),
  unitCode: z.string().nullish(),
  unitName: z.string(),
  nationalUnitCode: z.string().nullish(),
  suggestedCode: z.string().nullish(),
})
export type UnitSuggestion = z.infer<typeof unitSuggestionSchema>

/** Danh mục đơn vị quốc gia (`GET /national-units`, không phân trang; kèm đơn vị nội bộ đã ghép và số thuốc). */
export function useNationalUnits(includeInactive = false) {
  return useQuery({
    queryKey: ['national-units', 'list', includeInactive],
    staleTime: 5 * 60 * 1000,
    queryFn: async () =>
      z
        .array(nationalUnitSchema)
        .parse((await api.get('/national-units', { params: includeInactive ? { includeInactive: true } : {} })).data),
  })
}

/** Gợi ý mã quốc gia cho mọi đơn vị (`GET /national-units/suggestions`). `enabled` false thì không gọi. */
export function useNationalUnitSuggestions(enabled: boolean) {
  return useQuery({
    queryKey: ['national-units', 'suggestions'],
    enabled,
    queryFn: async () => z.array(unitSuggestionSchema).parse((await api.get('/national-units/suggestions')).data),
  })
}

/** Ghép / bỏ ghép mã đơn vị quốc gia (`PATCH /unit/:id/national-code`, quyền `unit:update`). */
export function useSetUnitNationalCode() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, nationalUnitCode }: { id: string; nationalUnitCode: string | null }) =>
      unitSchema.parse((await api.patch(`/unit/${id}/national-code`, { nationalUnitCode })).data),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ['units'] }),
        qc.invalidateQueries({ queryKey: ['national-units'] }),
      ]),
    onError: handledByCaller,
  })
}
