import { useState } from 'react'
import { CheckCircle2, Circle, Loader2, Pause, Play, Square, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import {
  DRUG_SYNC_STATUS_LABELS,
  isDrugSyncOpen,
  isDrugSyncRunning,
  useCancelDrugSyncRun,
  usePauseDrugSyncRun,
  useResumeDrugSyncRun,
  type DrugSyncRun,
  type DrugSyncStatus,
} from '@/api/hooks/use-drug-sync'
import { useCan } from '@/hooks/use-can'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DRUG_SYNC_STATUS_CLASS, formatSyncNum, toastDrugSyncError } from './drug-sync-errors'

/** Nhãn ngắn của đợt con (đơn vị tính) theo trạng thái. */
const CHILD_STATUS_TEXT: Partial<Record<DrugSyncStatus, string>> = {
  QUEUED: 'đang chờ',
  FETCHING: 'đang chạy',
  APPLYING: 'đang chạy',
  PAUSED: 'tạm dừng',
  SUCCEEDED: 'xong',
  FAILED: 'lỗi',
  CANCELLED: 'đã dừng',
}

export function DrugSyncStatusBadge({ status }: { status: DrugSyncStatus }) {
  return (
    <Badge variant='outline' className={DRUG_SYNC_STATUS_CLASS[status]}>
      {DRUG_SYNC_STATUS_LABELS[status]}
    </Badge>
  )
}

function ProgressBar({ value, max }: { value: number; max: number }) {
  const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  return (
    <div
      role='progressbar'
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className='bg-muted h-2 overflow-hidden rounded-full'
    >
      <div className='bg-primary h-full transition-all' style={{ width: `${percent}%` }} />
    </div>
  )
}

function StepIcon({ state }: { state: 'done' | 'active' | 'paused' | 'failed' | 'pending' }) {
  if (state === 'done') return <CheckCircle2 className='size-4 shrink-0 text-emerald-600 dark:text-emerald-400' />
  if (state === 'active') return <Loader2 className='size-4 shrink-0 animate-spin text-sky-600 dark:text-sky-400' />
  if (state === 'paused') return <Pause className='size-4 shrink-0 text-amber-600 dark:text-amber-400' />
  if (state === 'failed') return <XCircle className='text-destructive size-4 shrink-0' />
  return <Circle className='text-muted-foreground/50 size-4 shrink-0' />
}

/** Các bước + thanh tiến độ của đợt đồng bộ (dùng chung cho modal tiến trình và dialog chi tiết). */
export function DrugSyncProgress({ run }: { run: DrugSyncRun }) {
  const effectiveStatus = run.status === 'PAUSED' ? (run.resumeStatus ?? 'FETCHING') : run.status
  const paused = run.status === 'PAUSED'

  if (run.kind === 'UNITS') {
    const state =
      run.status === 'SUCCEEDED'
        ? 'done'
        : run.status === 'FAILED' || run.status === 'CANCELLED'
          ? 'failed'
          : 'active'
    return (
      <div className='space-y-2 rounded-md border p-3 text-sm'>
        <div className='flex items-center gap-2 font-medium'>
          <StepIcon state={state} />
          <span>Đồng bộ danh mục đơn vị tính từ CSDL Dược</span>
        </div>
        {run.total > 0 && (
          <p className='text-muted-foreground ps-6 text-xs tabular-nums'>
            Đã tải {formatSyncNum(run.total)} đơn vị · Tự ghép {formatSyncNum(run.unitsLinked)} · Tự tạo{' '}
            {formatSyncNum(run.unitsCreated)}
          </p>
        )}
      </div>
    )
  }

  const child = run.children[run.children.length - 1]
  const unitsState =
    child?.status === 'SUCCEEDED' ||
    effectiveStatus === 'APPLYING' ||
    run.status === 'SUCCEEDED' ||
    run.pagesTotal > 0
      ? 'done'
      : child?.status === 'FAILED'
        ? 'failed'
        : effectiveStatus === 'FETCHING'
          ? paused
            ? 'paused'
            : 'active'
          : 'pending'

  const fetchDone =
    effectiveStatus === 'APPLYING' ||
    run.status === 'SUCCEEDED' ||
    (run.pagesTotal > 0 && run.pagesDone >= run.pagesTotal)
  const fetchState = fetchDone
    ? 'done'
    : effectiveStatus === 'FETCHING' && unitsState === 'done'
      ? paused
        ? 'paused'
        : 'active'
      : run.status === 'FAILED' && unitsState === 'done' && run.pagesDone < run.pagesTotal
        ? 'failed'
        : 'pending'

  const applyTotal = Math.max(0, run.total - run.duplicates)
  const applyDone = run.inserted + run.updated + run.unchanged + run.promoted
  // Ghi cuốn chiếu từng trang: bước 3 chạy song song ngay từ khi trang đầu tiên về.
  const applyActive = effectiveStatus === 'APPLYING' || (effectiveStatus === 'FETCHING' && unitsState === 'done' && (applyDone > 0 || run.pagesDone > 0))
  const applyState =
    run.status === 'SUCCEEDED'
      ? 'done'
      : applyActive
        ? paused
          ? 'paused'
          : 'active'
        : run.status === 'FAILED' && unitsState === 'done' && fetchDone
          ? 'failed'
          : 'pending'

  const finalizeState = run.status === 'SUCCEEDED' ? 'done' : 'pending'

  const fetchPct = run.pagesTotal > 0 ? Math.min(100, Math.round((run.pagesDone / run.pagesTotal) * 100)) : 0
  const applyPct = applyTotal > 0 ? Math.min(100, Math.round((applyDone / applyTotal) * 100)) : 0

  return (
    <div className='space-y-3 rounded-md border p-3 text-sm'>
      <div className='flex items-center gap-2'>
        <StepIcon state={unitsState} />
        <span className='font-medium'>1. Đồng bộ đơn vị tính</span>
        {child && (
          <span className='text-muted-foreground text-xs'>
            ({CHILD_STATUS_TEXT[child.status] ?? 'đang chạy'})
          </span>
        )}
      </div>

      <div className='space-y-1'>
        <div className='flex items-center justify-between gap-2'>
          <div className='flex items-center gap-2'>
            <StepIcon state={fetchState} />
            <span className='font-medium'>2. Tải dữ liệu thuốc</span>
          </div>
          <span className='text-muted-foreground text-xs tabular-nums'>
            Trang {formatSyncNum(run.pagesDone)} / {run.pagesTotal > 0 ? formatSyncNum(run.pagesTotal) : '?'}
            {run.pagesTotal > 0 ? ` (${fetchPct}%)` : ''}
          </span>
        </div>
        <div className='ps-6'>
          <ProgressBar value={run.pagesDone} max={run.pagesTotal} />
        </div>
      </div>

      <div className='space-y-1'>
        <div className='flex items-center justify-between gap-2'>
          <div className='flex items-center gap-2'>
            <StepIcon state={applyState} />
            <span className='font-medium'>3. Ghi danh mục</span>
          </div>
          <span className='text-muted-foreground text-xs tabular-nums'>
            {formatSyncNum(applyDone)} / {applyTotal > 0 ? formatSyncNum(applyTotal) : '?'}
            {applyTotal > 0 ? ` (${applyPct}%)` : ''}
          </span>
        </div>
        <div className='ps-6'>
          <ProgressBar value={applyDone} max={applyTotal} />
        </div>
      </div>

      <div className='flex items-center gap-2'>
        <StepIcon state={finalizeState} />
        <span className='font-medium'>4. Hoàn tất</span>
        <span className='text-muted-foreground text-xs'>(ngừng hiệu lực, cập nhật cờ hàng hoá)</span>
      </div>
    </div>
  )
}

/** Các nút điều khiển Tạm dừng / Tiếp tục / Dừng (dùng chung cho modal tiến trình và dialog chi tiết). */
export function DrugSyncRunControls({ run, size = 'sm' }: { run: DrugSyncRun; size?: 'sm' | 'default' }) {
  const canSync = useCan('drug:sync')
  const pause = usePauseDrugSyncRun()
  const resume = useResumeDrugSyncRun()
  const cancel = useCancelDrugSyncRun()
  const [confirmResume, setConfirmResume] = useState(false)
  const [confirmStop, setConfirmStop] = useState(false)

  if (!canSync || !isDrugSyncOpen(run.status) || run.parentRunId) return null

  const running = isDrugSyncRunning(run.status)
  const paused = run.status === 'PAUSED'
  const canPause = running && run.kind !== 'UNITS'
  const busy = pause.isPending || resume.isPending || cancel.isPending

  const onPause = () =>
    pause.mutate(run.id, {
      onSuccess: () => toast.info('Đã tạm dừng đợt đồng bộ'),
      onError: (e) => toastDrugSyncError(e, 'Không tạm dừng được đợt đồng bộ'),
    })

  const onResume = () =>
    resume.mutate(run.id, {
      onSuccess: () => {
        setConfirmResume(false)
        toast.success('Đã tiếp tục đợt đồng bộ')
      },
      onError: (e) => {
        setConfirmResume(false)
        toastDrugSyncError(e, 'Không tiếp tục được đợt đồng bộ, đợt vẫn đang tạm dừng')
      },
    })

  const onStop = () =>
    cancel.mutate(run.id, {
      onSuccess: () => {
        setConfirmStop(false)
        toast.info('Đã dừng hẳn đợt đồng bộ')
      },
      onError: (e) => {
        setConfirmStop(false)
        toastDrugSyncError(e, 'Không dừng được đợt đồng bộ')
      },
    })

  return (
    <>
      <div className='flex flex-wrap items-center gap-2'>
        {canPause && (
          <Button variant='outline' size={size} onClick={onPause} disabled={busy}>
            <Pause className='size-4' /> Tạm dừng
          </Button>
        )}
        {paused && (
          <Button size={size} onClick={() => setConfirmResume(true)} disabled={busy}>
            <Play className='size-4' /> Tiếp tục
          </Button>
        )}
        <Button variant='destructive' size={size} onClick={() => setConfirmStop(true)} disabled={busy}>
          <Square className='size-4' /> Dừng
        </Button>
      </div>

      <ConfirmDialog
        open={confirmResume}
        onOpenChange={(o) => !o && !resume.isPending && setConfirmResume(false)}
        title='Tiếp tục đợt đồng bộ?'
        desc='Hệ thống sẽ chạy tiếp từ bước đã tạm dừng trước đó.'
        confirmText='Có, tiếp tục'
        cancelBtnText='Không'
        isLoading={resume.isPending}
        handleConfirm={onResume}
      />

      <ConfirmDialog
        open={confirmStop}
        onOpenChange={(o) => !o && !cancel.isPending && setConfirmStop(false)}
        destructive
        title='Dừng hẳn đợt đồng bộ?'
        desc={
          <span>
            Các thuốc đã ghi vẫn giữ nguyên, thuốc vắng trên nguồn sẽ <strong>không</strong> được chuyển ngừng hiệu lực.
            Không thể tiếp tục đợt này.
          </span>
        }
        confirmText='Có, dừng hẳn'
        cancelBtnText='Không'
        isLoading={cancel.isPending}
        handleConfirm={onStop}
      />
    </>
  )
}
