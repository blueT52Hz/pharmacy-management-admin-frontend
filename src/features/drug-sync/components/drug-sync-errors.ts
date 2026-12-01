import { toast } from 'sonner'
import { DRUG_SYNC_KIND_LABELS, isDrugSyncRunning, type DrugSyncRun, type DrugSyncStatus } from '@/api/hooks/use-drug-sync'
import { getApiError } from '@/lib/get-api-error'

export const DRUG_SYNC_STATUS_CLASS: Record<DrugSyncStatus, string> = {
  QUEUED: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400',
  FETCHING: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400',
  APPLYING: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400',
  PAUSED: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  SUCCEEDED: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  FAILED: 'border-destructive/30 bg-destructive/10 text-destructive',
  CANCELLED: 'border-border bg-muted text-muted-foreground',
}

export const formatSyncNum = (v: number) => v.toLocaleString('vi-VN')

type ConflictCounts = {
  status?: DrugSyncStatus | null
  conflicts?: number | null
  conflictsNew?: number | null
  conflictsCarried?: number | null
  conflictsAutoClosed?: number | null
}

/** Tooltip cho số xung đột đang đếm trực tiếp trong đợt. */
export const CONFLICT_LIVE_HINT = 'Đang đếm trong đợt, chưa gồm xung đột còn từ trước'

/** Đợt đang chờ/đang chạy: số xung đột là bộ đếm lũy kế của chính đợt, chưa chốt phân loại. */
export const isConflictCountLive = (run: Pick<ConflictCounts, 'status'>): boolean => isDrugSyncRunning(run.status)

/**
 * Số xung đột cần xử lý của đợt. Đang chờ/chạy: `conflicts` (chỉ xung đột do đợt sinh ra, 3 số phân loại chưa ghi).
 * Đã kết thúc/tạm dừng: mới + còn từ trước (tự hết coi như không có), kể cả khi bằng 0.
 */
export function pendingConflictCount(run: ConflictCounts): number {
  if (isConflictCountLive(run)) return run.conflicts ?? 0
  return (run.conflictsNew ?? 0) + (run.conflictsCarried ?? 0)
}

export function runKindLabel(run: Pick<DrugSyncRun, 'kind' | 'parentRunId'>): string {
  if (run.kind === 'UNITS' && run.parentRunId) return 'Đơn vị tính (kèm đồng bộ thuốc)'
  return DRUG_SYNC_KIND_LABELS[run.kind]
}

export function isSyncInProgressError(error: unknown): boolean {
  const e = getApiError(error)
  return e?.code === 'DRUG_SYNC_IN_PROGRESS' || String(e?.code) === '1608'
}

/** Map mã lỗi BE 1607 / 1608 / 1609 / 1624 / 1625 / 1626 sang thông báo tiếng Việt. */
export function toastDrugSyncError(error: unknown, fallback = 'Không thực hiện được thao tác đồng bộ, vui lòng thử lại') {
  const e = getApiError(error)
  const code = String(e?.code ?? '')
  if (code === 'DRUG_SYNC_IN_PROGRESS' || code === '1608') {
    toast.warning('Đang có đợt đồng bộ chạy hoặc tạm dừng, vui lòng chờ xong hoặc dừng trước')
  } else if (code === 'DRUG_SOURCE_UNAVAILABLE' || code === '1607') {
    toast.error('Không kết nối được nguồn CSDL Dược, thử lại sau')
  } else if (code === 'DRUG_SYNC_SUSPICIOUS' || code === '1609') {
    toast.error(e?.message ?? 'Nguồn trả thiếu dữ liệu bất thường. Kiểm tra nguồn rồi chạy lại với tuỳ chọn ép chạy.')
  } else if (code === 'DRUG_SYNC_RUN_STATE_INVALID') {
    toast.warning(e?.message ?? 'Trạng thái đợt đồng bộ đã thay đổi, vui lòng thử lại')
  } else if (code === 'DRUG_CONFLICT_SYNC_RUNNING') {
    toast.warning(e?.message ?? 'Không thể xử lý xung đột khi đồng bộ đang diễn ra')
  } else if (code === 'DRUG_CONFLICT_RUN_LOCKED') {
    toast.warning(e?.message ?? 'Chỉ xử lý xung đột ở đợt đồng bộ mới nhất')
  } else {
    toast.error(e?.message ?? fallback)
  }
}
