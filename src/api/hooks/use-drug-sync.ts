import { useEffect, useRef } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { bePageSchema } from '@/api/contract'
import { api } from '@/api/client'
import { handledByCaller } from './use-rbac-invalidate'

/**
 * Đồng bộ CSDL Dược chạy nền ở BE (quyền `drug:sync`): `POST /drug/sync` chỉ tạo run (202 `{ runId }`), tiến độ lấy
 * từ `GET /drug/sync/runs/current` nên rời trang rồi quay lại vẫn thấy.
 */
export const drugSyncKindSchema = z.enum(['FULL', 'INCREMENTAL', 'UNITS'])
export type DrugSyncKind = z.infer<typeof drugSyncKindSchema>
export const DRUG_SYNC_KIND_LABELS: Record<DrugSyncKind, string> = {
  FULL: 'Đầy đủ',
  INCREMENTAL: 'Thay đổi gần đây',
  UNITS: 'Đơn vị tính',
}

/** Trạng thái run của BE (enum `drug_sync_runs.status`). */
export const drugSyncStatusSchema = z.enum(['QUEUED', 'FETCHING', 'APPLYING', 'SUCCEEDED', 'FAILED', 'CANCELLED'])
export type DrugSyncStatus = z.infer<typeof drugSyncStatusSchema>
export const DRUG_SYNC_STATUS_LABELS: Record<DrugSyncStatus, string> = {
  QUEUED: 'Đang chờ',
  FETCHING: 'Đang tải dữ liệu',
  APPLYING: 'Đang ghi danh mục',
  SUCCEEDED: 'Thành công',
  FAILED: 'Thất bại',
  CANCELLED: 'Đã huỷ',
}

const num = z.coerce.number().nullish().transform((v) => v ?? 0)

export const drugSyncRunSchema = z.object({
  id: z.string(),
  kind: drugSyncKindSchema,
  status: drugSyncStatusSchema,
  force: z.boolean().nullish(),
  limit: z.number().nullish(),
  updatedFrom: z.string().nullish(),
  total: num,
  pagesTotal: num,
  pagesDone: num,
  inserted: num,
  updated: num,
  unchanged: num,
  promoted: num,
  conflicts: num,
  deactivated: num,
  /** Số `id` thuốc trùng bị lọc (giữ 1 bản). */
  duplicates: num,
  warnings: z.array(z.string()).nullish().transform((v) => v ?? []),
  error: z.string().nullish(),
  startedAt: z.string().nullish(),
  finishedAt: z.string().nullish(),
  createdAt: z.string().nullish(),
  createdBy: z.unknown().optional(),
})
export type DrugSyncRun = z.infer<typeof drugSyncRunSchema>

const runsPageSchema = bePageSchema(drugSyncRunSchema)

const CURRENT_KEY = ['drug-sync', 'current'] as const
const RUNS_KEY = ['drug-sync', 'runs'] as const

/** Run đang chạy (null = không có). Poll 3 giây khi đang có run; xong thì làm mới lịch sử và danh mục thuốc. */
export function useCurrentDrugSyncRun(enabled = true) {
  const qc = useQueryClient()
  const query = useQuery<DrugSyncRun | null>({
    queryKey: CURRENT_KEY,
    enabled,
    refetchOnWindowFocus: true,
    refetchInterval: (q) => (q.state.data ? 3000 : false),
    queryFn: async ({ signal }) => {
      const { data } = await api.get('/drug/sync/runs/current', { signal })
      return data ? drugSyncRunSchema.parse(data) : null
    },
  })
  const wasRunning = useRef(false)
  const running = !!query.data
  useEffect(() => {
    if (wasRunning.current && !running) {
      void qc.invalidateQueries({ queryKey: RUNS_KEY })
      void qc.invalidateQueries({ queryKey: ['national-drugs'] })
      void qc.invalidateQueries({ queryKey: ['catalog-drugs'] })
      void qc.invalidateQueries({ queryKey: ['units'] })
    }
    wasRunning.current = running
  }, [running, qc])
  return query
}

export function useDrugSyncRuns(page: number, limit: number, enabled = true) {
  return useQuery({
    queryKey: [...RUNS_KEY, page, limit],
    enabled,
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) =>
      runsPageSchema.parse((await api.get('/drug/sync/runs', { signal, params: { page, limit } })).data),
  })
}

export type StartDrugSyncInput = { kind: DrugSyncKind; force?: boolean; limit?: number }

/** Tạo run. Lỗi 1608 (đang có run chạy) và các lỗi khác do nơi gọi báo. */
export function useStartDrugSync() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: StartDrugSyncInput) =>
      z.object({ runId: z.string() }).parse((await api.post('/drug/sync', input)).data),
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: CURRENT_KEY }),
        qc.invalidateQueries({ queryKey: RUNS_KEY }),
      ]),
    onError: handledByCaller,
  })
}

export function useCancelDrugSyncRun() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      drugSyncRunSchema.parse((await api.post(`/drug/sync/runs/${encodeURIComponent(id)}/cancel`)).data),
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: CURRENT_KEY }),
        qc.invalidateQueries({ queryKey: RUNS_KEY }),
      ]),
    onError: handledByCaller,
  })
}
