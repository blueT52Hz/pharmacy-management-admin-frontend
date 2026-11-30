import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { bePageSchema } from '@/api/contract'
import { api } from '@/api/client'
import { handledByCaller } from './use-rbac-invalidate'

/**
 * Xung đột giữa giá trị nhập tay và giá trị CSDL Dược khi đồng bộ (quyền `drug:conflict:read` / `drug:conflict:resolve`).
 */
export const conflictStatusSchema = z.enum(['PENDING', 'KEPT_LOCAL', 'TOOK_SOURCE', 'SUPERSEDED'])
export type ConflictStatus = z.infer<typeof conflictStatusSchema>
export const CONFLICT_STATUS_LABELS: Record<ConflictStatus, string> = {
  PENDING: 'Chờ duyệt',
  KEPT_LOCAL: 'Đã giữ bản hiện tại',
  TOOK_SOURCE: 'Đã lấy bản CSDL Dược',
  SUPERSEDED: 'Tự hết',
}

/** 13 trường đồng bộ ghi vào `drugs` (tên cột). Nhãn hiển thị luôn ưu tiên `fieldLabel` BE trả. */
export const CONFLICT_FIELDS: { value: string; label: string }[] = [
  { value: 'code', label: 'Mã định danh' },
  { value: 'name', label: 'Tên thuốc' },
  { value: 'registrationNumber', label: 'Số đăng ký' },
  { value: 'registeredAt', label: 'Ngày cấp SĐK' },
  { value: 'registrationExpiresAt', label: 'Ngày hết hạn SĐK' },
  { value: 'strength', label: 'Hàm lượng' },
  { value: 'ingredients', label: 'Hoạt chất' },
  { value: 'isPrescription', label: 'Thuốc kê đơn' },
  { value: 'specialControlType', label: 'Loại kiểm soát đặc biệt' },
  { value: 'drugGroup', label: 'Nhóm thuốc' },
  { value: 'manufacturerName', label: 'Nhà sản xuất' },
  { value: 'countryOfOrigin', label: 'Nước sản xuất' },
  { value: 'route', label: 'Đường dùng' },
]

export const drugConflictSchema = z.object({
  id: z.string(),
  drugId: z.string(),
  drug: z.object({
    id: z.string(),
    code: z.string().nullish(),
    name: z.string(),
    registrationNumber: z.string().nullish(),
  }),
  field: z.string(),
  fieldLabel: z.string().nullish(),
  localValue: z.string().nullish(),
  sourceValue: z.string().nullish(),
  status: z.string(),
  isNew: z.boolean().nullish(),
  detectedAt: z.string(),
  resolvedAt: z.string().nullish(),
  resolvedBy: z.unknown().optional(),
})
export type DrugConflict = z.infer<typeof drugConflictSchema>

export type ConflictChoice = 'KEEP_LOCAL' | 'TAKE_SOURCE'

export type DrugConflictQuery = {
  runId?: string
  page: number
  limit: number
  status?: ConflictStatus
  field?: string
  search?: string
}

const KEY = ['drug-conflicts'] as const

export function useDrugConflicts(q: DrugConflictQuery, enabled = true, poll = false) {
  return useQuery({
    queryKey: [...KEY, 'list', q],
    enabled,
    placeholderData: keepPreviousData,
    refetchInterval: poll && q.page === 1 ? 3000 : false,
    queryFn: async ({ signal }) =>
      bePageSchema(drugConflictSchema).parse(
        (
          await api.get('/drug/conflicts', {
            signal,
            params: { ...q, runId: q.runId || undefined, search: q.search || undefined },
          })
        ).data
      ),
  })
}

/** Số xung đột PENDING cho badge menu. `enabled` false thì không gọi. */
export function useDrugConflictCount(enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, 'count'],
    enabled,
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: false,
    queryFn: async ({ signal }) =>
      z.object({ pending: z.number() }).parse((await api.get('/drug/conflicts/count', { signal })).data).pending,
  })
}

export type ResolveDrugConflictsInput = {
  runId: string
  items: { id: string; choice: ConflictChoice }[]
}

/** Duyệt 1–200 xung đột ở đợt đồng bộ mới nhất. Nơi gọi báo lỗi/thành công. */
export function useResolveDrugConflicts() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: ResolveDrugConflictsInput) =>
      z.object({ resolved: z.number() }).parse((await api.post('/drug/conflicts/resolve', input)).data),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: KEY }),
        qc.invalidateQueries({ queryKey: ['drug-sync'] }),
        qc.invalidateQueries({ queryKey: ['national-drugs'] }),
        qc.invalidateQueries({ queryKey: ['catalog-drugs'] }),
      ]),
    onError: handledByCaller,
  })
}
