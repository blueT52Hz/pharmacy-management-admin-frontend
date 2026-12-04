import { useEffect, useRef } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { bePageSchema } from '@/api/contract'
import { api } from '@/api/client'
import { handledByCaller } from './use-rbac-invalidate'

/**
 * Đồng bộ CSDL Dược chạy nền ở BE: `POST /drug/sync` chỉ tạo run (202 `{ runId }`), tiến độ lấy từ
 * `GET /drug/sync/runs/current` hoặc `GET /drug/sync/runs/:id` nên rời trang rồi quay lại vẫn thấy.
 */
export const drugSyncKindSchema = z.enum(['FULL', 'INCREMENTAL', 'UNITS'])
export type DrugSyncKind = z.infer<typeof drugSyncKindSchema>
export const DRUG_SYNC_KIND_LABELS: Record<DrugSyncKind, string> = {
  FULL: 'Đầy đủ',
  INCREMENTAL: 'Thay đổi gần đây',
  UNITS: 'Đơn vị tính',
}

/** Trạng thái run của BE (enum `drug_sync_runs.status`). */
export const drugSyncStatusSchema = z.enum([
  'QUEUED',
  'FETCHING',
  'APPLYING',
  'PAUSED',
  'SUCCEEDED',
  'FAILED',
  'CANCELLED',
])
export type DrugSyncStatus = z.infer<typeof drugSyncStatusSchema>
export const DRUG_SYNC_STATUS_LABELS: Record<DrugSyncStatus, string> = {
  QUEUED: 'Đang chờ',
  FETCHING: 'Đang tải dữ liệu',
  APPLYING: 'Đang ghi danh mục',
  PAUSED: 'Tạm dừng',
  SUCCEEDED: 'Thành công',
  FAILED: 'Thất bại',
  CANCELLED: 'Đã dừng',
}

export const isDrugSyncRunning = (status?: DrugSyncStatus | null): boolean =>
  status === 'QUEUED' || status === 'FETCHING' || status === 'APPLYING'

export const isDrugSyncOpen = (status?: DrugSyncStatus | null): boolean =>
  isDrugSyncRunning(status) || status === 'PAUSED'

export const drugSyncItemActionSchema = z.enum(['INSERTED', 'UPDATED', 'PROMOTED', 'UNCHANGED', 'DEACTIVATED'])
export type DrugSyncItemAction = z.infer<typeof drugSyncItemActionSchema>
export const DRUG_SYNC_ITEM_ACTION_LABELS: Record<DrugSyncItemAction, string> = {
  INSERTED: 'Thêm mới',
  UPDATED: 'Cập nhật',
  PROMOTED: 'Gắn vào thuốc tự thêm',
  UNCHANGED: 'Không đổi',
  DEACTIVATED: 'Ngừng hiệu lực',
}

const num = z.coerce
  .number()
  .nullish()
  .transform((v) => v ?? 0)

const childRunSchema = z.object({
  id: z.string(),
  status: drugSyncStatusSchema,
})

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
  /** Tổng số cảnh báo thật (cột `warnings` chỉ giữ ≤200 dòng đầu). Đợt/BE cũ không có thì lấy số dòng `warnings`. */
  warningCount: z.number().nullish(),
  warnings: z
    .array(z.string())
    .nullish()
    .transform((v) => v ?? []),
  error: z.string().nullish(),
  startedAt: z.string().nullish(),
  finishedAt: z.string().nullish(),
  createdAt: z.string().nullish(),
  createdBy: z.unknown().optional(),
  // Cột mở rộng cho lịch sử đợt, tạm dừng và xung đột chốt theo đợt (nullish để tương thích BE cũ).
  parentRunId: z.string().nullish(),
  resumeStatus: drugSyncStatusSchema.nullish(),
  pausedAt: z.string().nullish(),
  unitsLinked: num,
  unitsCreated: num,
  conflictsNew: num,
  conflictsCarried: num,
  conflictsAutoClosed: num,
  isLatestDrugRun: z.boolean().nullish(),
  latestDrugRunId: z.string().nullish(),
  conflictsEditable: z.boolean().nullish(),
  conflictLockReason: z.enum(['SYNC_RUNNING', 'NOT_LATEST']).nullish(),
  pendingConflicts: num,
  children: z
    .array(childRunSchema)
    .nullish()
    .transform((v) => v ?? []),
  itemsPurged: z.boolean().nullish(),
  conflictsPurged: z.boolean().nullish(),
  unmappedUnits: z.number().nullish(),
})
export type DrugSyncRun = z.infer<typeof drugSyncRunSchema>

/** Tổng cảnh báo của đợt (ưu tiên `warningCount` BE, đợt cũ rơi về số dòng đã lưu). */
export const drugSyncWarningTotal = (run: Pick<DrugSyncRun, 'warningCount' | 'warnings'>): number =>
  run.warningCount ?? run.warnings.length

export const drugSyncRunItemSchema = z.object({
  id: z.string(),
  entity: z.enum(['DRUG', 'UNIT']),
  action: drugSyncItemActionSchema,
  code: z.string(),
  changedFields: z
    .array(z.string())
    .nullish()
    .transform((v) => v ?? []),
  changedFieldLabels: z
    .array(z.string())
    .nullish()
    .transform((v) => v ?? []),
  /** Chi tiết cũ → mới theo cột. `null` = đợt cũ (chỉ có tên cột); `conflict` = máy giữ giá trị riêng, `to` chưa được áp. */
  changes: z
    .record(
      z.string(),
      z.object({
        from: z.string().nullish(),
        to: z.string().nullish(),
        conflict: z.boolean().nullish(),
      })
    )
    .nullish()
    .transform((v) => v ?? null),
  conflictCount: num,
  drug: z
    .object({
      id: z.string(),
      name: z.string(),
      registrationNumber: z.string().nullish(),
      status: z.string(),
    })
    .nullish(),
  unit: z
    .object({
      code: z.string(),
      name: z.string(),
      isActive: z.boolean(),
      mappedUnits: z.array(z.object({ id: z.string(), code: z.string(), name: z.string() })),
    })
    .nullish(),
})
export type DrugSyncRunItem = z.infer<typeof drugSyncRunItemSchema>

const runItemsPageSchema = bePageSchema(drugSyncRunItemSchema).extend({
  counts: z.record(z.string(), z.number()).nullish().transform((v) => v ?? {}),
  unitMappingCounts: z
    .object({ LINKED: z.number(), CREATED: z.number(), UNMAPPED: z.number() })
    .partial()
    .nullish(),
  unitMappingTracked: z.boolean().nullish(),
})

export const drugSyncWarningSchema = z.object({
  id: z.string(),
  message: z.string(),
  createdAt: z.string().nullish(),
})
const runWarningsPageSchema = bePageSchema(drugSyncWarningSchema)

const runsPageSchema = bePageSchema(drugSyncRunSchema)

const ROOT_KEY = ['drug-sync'] as const
const CURRENT_KEY = ['drug-sync', 'current'] as const
const RUNS_KEY = ['drug-sync', 'runs'] as const
const DETAIL_KEY = ['drug-sync', 'detail'] as const

function invalidateAfterFinish(qc: ReturnType<typeof useQueryClient>) {
  void qc.invalidateQueries({ queryKey: ROOT_KEY })
  void qc.invalidateQueries({ queryKey: ['national-drugs'] })
  void qc.invalidateQueries({ queryKey: ['catalog-drugs'] })
  void qc.invalidateQueries({ queryKey: ['units'] })
  void qc.invalidateQueries({ queryKey: ['national-units'] })
  void qc.invalidateQueries({ queryKey: ['drug-conflicts'] })
}

/** Run đang mở (chạy hoặc tạm dừng; null = không có). Poll 3s khi RUNNING, 15s khi PAUSED; xong thì làm mới danh mục. */
export function useCurrentDrugSyncRun(enabled = true) {
  const qc = useQueryClient()
  const query = useQuery<DrugSyncRun | null>({
    queryKey: CURRENT_KEY,
    enabled,
    refetchOnWindowFocus: true,
    refetchInterval: (q) => {
      const status = q.state.data?.status
      if (isDrugSyncRunning(status)) return 3000
      if (status === 'PAUSED') return 15_000
      return false
    },
    queryFn: async ({ signal }) => {
      const { data } = await api.get('/drug/sync/runs/current', { signal })
      return data ? drugSyncRunSchema.parse(data) : null
    },
  })
  const wasOpen = useRef(false)
  const open = !!query.data
  useEffect(() => {
    if (wasOpen.current && !open) invalidateAfterFinish(qc)
    wasOpen.current = open
  }, [open, qc])
  return query
}

export type DrugSyncScope = 'DRUGS' | 'UNITS'
export type DrugSyncBucket = 'OPEN' | 'FINISHED'

/** Lịch sử các đợt đồng bộ. Hỗ trợ lọc theo loại (`scope`) và nhóm mở / đã kết thúc (`bucket`). */
export function useDrugSyncRuns(
  page: number,
  limit: number,
  options?: { enabled?: boolean; poll?: boolean | number; scope?: DrugSyncScope; bucket?: DrugSyncBucket }
) {
  const enabled = options?.enabled ?? true
  const poll = options?.poll ?? false
  const scope = options?.scope
  const bucket = options?.bucket
  return useQuery({
    queryKey: [...RUNS_KEY, page, limit, scope ?? 'ALL', bucket ?? 'ALL'],
    enabled,
    placeholderData: keepPreviousData,
    refetchInterval: poll ? (typeof poll === 'number' ? poll : 3000) : false,
    queryFn: async ({ signal }) =>
      runsPageSchema.parse(
        (
          await api.get('/drug/sync/runs', {
            signal,
            params: { page, limit, scope: scope || undefined, bucket: bucket || undefined },
          })
        ).data
      ),
  })
}

/** Chi tiết một đợt: poll 3s khi RUNNING, 15s khi PAUSED, dừng khi kết thúc. */
export function useDrugSyncRun(id: string | null | undefined, enabled = true) {
  const qc = useQueryClient()
  const query = useQuery<DrugSyncRun>({
    queryKey: [...DETAIL_KEY, id],
    enabled: enabled && !!id,
    refetchInterval: (q) => {
      const status = q.state.data?.status
      if (isDrugSyncRunning(status)) return 3000
      if (status === 'PAUSED') return 15_000
      return false
    },
    queryFn: async ({ signal }) =>
      drugSyncRunSchema.parse((await api.get(`/drug/sync/runs/${encodeURIComponent(id!)}`, { signal })).data),
  })
  const wasOpen = useRef(false)
  const open = isDrugSyncOpen(query.data?.status)
  useEffect(() => {
    if (wasOpen.current && !open && query.data) invalidateAfterFinish(qc)
    wasOpen.current = open
  }, [open, query.data, qc])
  return query
}

export type DrugSyncUnitMapping = 'LINKED' | 'CREATED' | 'UNMAPPED'

export type DrugSyncRunItemsParams = {
  action?: DrugSyncItemAction
  /** Chỉ cho đợt đơn vị: tự ghép / tự tạo / chưa ghép (BE tự ép entity UNIT). */
  mapping?: DrugSyncUnitMapping
  search?: string
  page: number
  limit?: number
}

/** Danh sách thuốc/đơn vị của một đợt (mới ghi trước). Chỉ poll trang 1 khi đợt đang RUNNING. */
export function useDrugSyncRunItems(
  runId: string | null | undefined,
  params: DrugSyncRunItemsParams,
  options?: { enabled?: boolean; poll?: boolean }
) {
  const limit = params.limit ?? 20
  return useQuery({
    queryKey: [...DETAIL_KEY, runId, 'items', { ...params, limit }],
    enabled: (options?.enabled ?? true) && !!runId,
    placeholderData: keepPreviousData,
    refetchInterval: options?.poll && params.page === 1 ? 3000 : false,
    queryFn: async ({ signal }) =>
      runItemsPageSchema.parse(
        (
          await api.get(`/drug/sync/runs/${encodeURIComponent(runId!)}/items`, {
            signal,
            params: {
              action: params.action || undefined,
              mapping: params.mapping || undefined,
              search: params.search || undefined,
              page: params.page,
              limit,
            },
          })
        ).data
      ),
  })
}

/** Cảnh báo của một đợt (phân trang, tìm theo nội dung). Đợt cũ chỉ có tối đa 200 dòng thật. */
export function useDrugSyncRunWarnings(
  runId: string | null | undefined,
  params: { page: number; limit?: number; search?: string },
  options?: { enabled?: boolean; poll?: boolean }
) {
  const limit = params.limit ?? 20
  return useQuery({
    queryKey: [...DETAIL_KEY, runId, 'warnings', { page: params.page, limit, search: params.search ?? '' }],
    enabled: (options?.enabled ?? true) && !!runId,
    placeholderData: keepPreviousData,
    refetchInterval: options?.poll ? 3000 : false,
    queryFn: async ({ signal }) =>
      runWarningsPageSchema.parse(
        (
          await api.get(`/drug/sync/runs/${encodeURIComponent(runId!)}/warnings`, {
            signal,
            params: { page: params.page, limit, search: params.search || undefined },
          })
        ).data
      ),
  })
}

export type StartDrugSyncInput = { kind: DrugSyncKind; force?: boolean; limit?: number }

/** Tạo run. Lỗi 1608 (đang có run chạy/tạm dừng) và các lỗi khác do nơi gọi báo. */
export function useStartDrugSync() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: StartDrugSyncInput) =>
      z.object({ runId: z.string() }).parse((await api.post('/drug/sync', input)).data),
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: CURRENT_KEY }),
        qc.invalidateQueries({ queryKey: RUNS_KEY }),
        qc.invalidateQueries({ queryKey: DETAIL_KEY }),
      ]),
    onError: handledByCaller,
  })
}

export function usePauseDrugSyncRun() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      drugSyncRunSchema.parse((await api.post(`/drug/sync/runs/${encodeURIComponent(id)}/pause`)).data),
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: CURRENT_KEY }),
        qc.invalidateQueries({ queryKey: RUNS_KEY }),
        qc.invalidateQueries({ queryKey: DETAIL_KEY }),
        qc.invalidateQueries({ queryKey: ['drug-conflicts'] }),
      ]),
    onError: handledByCaller,
  })
}

export function useResumeDrugSyncRun() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      drugSyncRunSchema.parse((await api.post(`/drug/sync/runs/${encodeURIComponent(id)}/resume`)).data),
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: CURRENT_KEY }),
        qc.invalidateQueries({ queryKey: RUNS_KEY }),
        qc.invalidateQueries({ queryKey: DETAIL_KEY }),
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
        qc.invalidateQueries({ queryKey: DETAIL_KEY }),
        qc.invalidateQueries({ queryKey: ['drug-conflicts'] }),
      ]),
    onError: handledByCaller,
  })
}
