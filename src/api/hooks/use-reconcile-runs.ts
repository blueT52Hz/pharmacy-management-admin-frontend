import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { bePageSchema } from '@/api/contract'
import { api } from '@/api/client'
import { addDaysIso } from '@/lib/vn-time'
import { feedRetry } from './use-audit-logs'

/**
 * Nhật ký đối soát doanh thu (Đợt 3 BE bổ sung, 2026-11-05). Chỉ ADMIN có `report:reconcile` (SUPER_ADMIN luôn qua).
 * BE chạy đối soát hằng đêm (CRON) và cho chạy tay: so sổ phụ doanh thu (`sales_daily`, bảng tổng hợp sản phẩm) với
 * dữ liệu gốc, chênh thì tự sửa và ghi lại chỗ lệch.
 */
export const reconcileStatusSchema = z.enum(['RUNNING', 'SUCCESS', 'FAILED'])
export type ReconcileStatus = z.infer<typeof reconcileStatusSchema>
export const RECONCILE_STATUS_LABELS: Record<ReconcileStatus, string> = {
  RUNNING: 'Đang chạy',
  SUCCESS: 'Thành công',
  FAILED: 'Thất bại',
}
export const RECONCILE_TRIGGER_LABELS: Record<string, string> = { CRON: 'Tự động hằng đêm', MANUAL: 'Chạy tay' }

const counts = z.object({ orderCount: z.coerce.number(), revenue: z.coerce.number() })

/** Chênh ở bảng `sales_daily`: theo chi nhánh × ngày × kênh, có số sổ phụ (`stored`) và số đúng (`expected`). */
const dailyMismatchSchema = z.object({
  table: z.literal('sales_daily'),
  branchId: z.string().nullish(),
  date: z.string(),
  channel: z.string().nullish(),
  stored: counts,
  expected: counts,
})
/** Chênh ở bảng tổng hợp sản phẩm: chỉ có số chênh (= đúng − sổ phụ). */
const productMismatchSchema = z.object({
  table: z.string(),
  date: z.string(),
  rowCount: z.coerce.number(),
  qtyBaseDiff: z.coerce.number(),
  revenueDiff: z.coerce.number(),
  cogsAmountDiff: z.coerce.number(),
})
export const reconcileMismatchSchema = z.union([dailyMismatchSchema, productMismatchSchema])
export type ReconcileMismatch = z.infer<typeof reconcileMismatchSchema>
export const isDailyMismatch = (m: ReconcileMismatch): m is z.infer<typeof dailyMismatchSchema> =>
  m.table === 'sales_daily' && 'stored' in m

export const reconcileRunSchema = z.object({
  id: z.string(),
  startedAt: z.string(),
  finishedAt: z.string().nullish(),
  trigger: z.string(),
  actorId: z.string().nullish(),
  fromDate: z.string(),
  toDate: z.string(),
  status: reconcileStatusSchema.or(z.string()),
  mismatchCount: z.coerce.number(),
  errorMessage: z.string().nullish(),
  /** Chỉ có ở chi tiết (`GET /reports/reconcile-runs/:id`), tối đa 100. */
  mismatches: z.array(reconcileMismatchSchema).optional(),
})
export type ReconcileRun = z.infer<typeof reconcileRunSchema>

export interface ReconcileRunsQuery {
  page: number
  limit: number
  status?: ReconcileStatus
  /** true = chỉ lần có lệch; false = chỉ lần không lệch. */
  hasMismatch?: boolean
}

/** BE: tối đa 31 ngày, `toDate` không quá hôm nay, `fromDate ≤ toDate` (sai = 1002). */
export const RECONCILE_MAX_DAYS = 31

/** Ngày trước `iso` (YYYY-MM-DD), theo lịch (thuần chuỗi, không phụ thuộc múi giờ). */
export function previousDayIso(iso: string): string {
  return addDaysIso(iso, -1)
}

/** Lỗi khoảng ngày chạy tay (null = hợp lệ). `today` dạng YYYY-MM-DD giờ VN (`vnTodayIso()`). */

export function reconcileRangeIssue(fromDate: string, toDate: string, today: string): string | null {
  if (!fromDate || !toDate) return 'Chọn đủ Từ ngày và Đến ngày'
  if (fromDate > toDate) return 'Ngày bắt đầu đang sau ngày kết thúc'
  // BE 19/11 (L6): đối soát tay chỉ tới hôm qua (giờ VN) — hôm nay chưa hết ngày, toDate ≥ hôm nay → 1002.
  if (toDate >= today) return 'Đến ngày tối đa là hôm qua — hôm nay chưa kết thúc'
  const days = (Date.parse(toDate) - Date.parse(fromDate)) / 86_400_000 + 1
  if (days > RECONCILE_MAX_DAYS) return `Đối soát tối đa ${RECONCILE_MAX_DAYS} ngày mỗi lần`
  return null
}

const KEY = ['reconcile-runs'] as const

export function useReconcileRuns(q: ReconcileRunsQuery, enabled = true) {
  return useQuery({
    queryKey: [...KEY, q],
    enabled,
    placeholderData: keepPreviousData,
    retry: feedRetry,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) =>
      bePageSchema(reconcileRunSchema).parse(
        (
          await api.get('/reports/reconcile-runs', {
            signal,
            params: { page: q.page, limit: q.limit, status: q.status, hasMismatch: q.hasMismatch },
          })
        ).data
      ),
  })
}

/** Chi tiết một lần chạy kèm `mismatches`. `id` undefined = không gọi. */
export function useReconcileRun(id: string | undefined) {
  return useQuery({
    queryKey: [...KEY, 'detail', id],
    enabled: !!id,
    retry: feedRetry,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) =>
      reconcileRunSchema.parse((await api.get(`/reports/reconcile-runs/${encodeURIComponent(id!)}`, { signal })).data),
  })
}

/**
 * "Chạy đối soát ngay": BE chạy ĐỒNG BỘ (vài giây tới vài chục giây). HTTP 200 kể cả khi `status = FAILED` (kèm
 * `errorMessage`). 1002 khi khoảng sai hoặc "Đối soát đang chạy". Lỗi do nơi gọi hiển thị.
 */
export function useRunReconcile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { fromDate: string; toDate: string }) =>
      reconcileRunSchema.parse((await api.post('/reports/reconcile', input, { timeout: 120_000 })).data),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
    onError: () => {},
  })
}
