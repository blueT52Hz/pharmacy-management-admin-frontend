import { useNavigate } from '@tanstack/react-router'
import { ExternalLink, Loader2 } from 'lucide-react'
import { isDrugSyncOpen, isDrugSyncRunning, useDrugSyncRun, type DrugSyncRun } from '@/api/hooks/use-drug-sync'
import { formatDateTime } from '@/lib/format-display'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { AccountSettingsLink } from './account-settings-button'
import { CONFLICT_LIVE_HINT, formatSyncNum, isConflictCountLive, pendingConflictCount, runKindLabel } from './drug-sync-errors'
import { DrugSyncProgress, DrugSyncRunControls, DrugSyncStatusBadge } from './drug-sync-progress'
import type { SyncTarget } from './drug-sync-start-dialog'

interface DrugSyncProgressViewProps {
  runId: string
  /** Loại nút người dùng vừa bấm; nếu khác loại đợt đang chạy thì hiện ghi chú. */
  requestedTarget?: SyncTarget
  onClose: () => void
}

function progressTitle(run: DrugSyncRun): string {
  if (run.status === 'PAUSED') return 'Đã tạm dừng'
  if (run.status === 'SUCCEEDED') return 'Đồng bộ xong'
  if (run.status === 'FAILED') return 'Đồng bộ thất bại'
  if (run.status === 'CANCELLED') return 'Đã dừng'
  return run.kind === 'UNITS' ? 'Đang đồng bộ đơn vị tính' : 'Đang đồng bộ danh mục thuốc'
}

/** Nội dung modal tiến trình của một đợt (poll 3s RUNNING / 15s PAUSED, dừng khi kết thúc). */
export function DrugSyncProgressView({ runId, requestedTarget, onClose }: DrugSyncProgressViewProps) {
  const navigate = useNavigate()
  const { data: run, isLoading } = useDrugSyncRun(runId)

  if (isLoading || !run) {
    return (
      <div className='space-y-3 py-4'>
        <Skeleton className='h-6 w-56' />
        <Skeleton className='h-28 w-full' />
        <Skeleton className='h-12 w-full' />
      </div>
    )
  }

  const running = isDrugSyncRunning(run.status)
  const open = isDrugSyncOpen(run.status)
  const mismatch =
    open &&
    ((requestedTarget === 'UNITS' && run.kind !== 'UNITS') || (requestedTarget === 'DRUGS' && run.kind === 'UNITS'))
  const isSuspicious = !!run.error && (run.error.includes('INACTIVE') || run.error.includes('force'))

  const openDetail = () => {
    onClose()
    void navigate({ to: '/drug-sync', search: { run: run.id } as never })
  }

  const quickStats: [string, number][] =
    run.kind === 'UNITS'
      ? [
          ['Tổng nguồn', run.total],
          ['Thêm mới', run.inserted],
          ['Cập nhật', run.updated],
          ['Tự ghép', run.unitsLinked],
          ['Tự tạo', run.unitsCreated],
        ]
      : [
          ['Thêm mới', run.inserted],
          ['Cập nhật', run.updated],
          ['Gắn vào thuốc tự thêm', run.promoted],
          ['Không đổi', run.unchanged],
          ['Xung đột', pendingConflictCount(run)],
        ]

  return (
    <>
      <DialogHeader className='text-start'>
        <DialogTitle className='flex flex-wrap items-center gap-2'>
          {running && <Loader2 className='size-4 animate-spin' />}
          <span>{progressTitle(run)}</span>
          <DrugSyncStatusBadge status={run.status} />
        </DialogTitle>
        <DialogDescription>
          {runKindLabel(run)}
          {run.startedAt ? ` · Bắt đầu ${formatDateTime(run.startedAt)}` : ''}
          {open ? ' · Có thể đóng hộp thoại này, đợt vẫn chạy nền ở máy chủ.' : ''}
        </DialogDescription>
      </DialogHeader>

      {mismatch && (
        <Alert>
          <AlertDescription>
            Đang có đợt đồng bộ {run.kind === 'UNITS' ? 'đơn vị tính' : 'thuốc'} chạy, chỉ chạy được một đợt mỗi lúc.
          </AlertDescription>
        </Alert>
      )}

      <DrugSyncProgress run={run} />

      <dl className='grid grid-cols-2 gap-2 rounded-md border p-3 text-sm sm:grid-cols-5'>
        {quickStats.map(([label, value]) => (
          <div key={label} title={label === 'Xung đột' && isConflictCountLive(run) ? CONFLICT_LIVE_HINT : undefined}>
            <dt className='text-muted-foreground text-xs'>{label}</dt>
            <dd className='font-semibold tabular-nums'>{formatSyncNum(value)}</dd>
          </div>
        ))}
      </dl>

      {run.error && (
        <div className='space-y-2'>
          <Alert variant={run.status === 'PAUSED' ? 'default' : 'destructive'}>
            <AlertTitle>{run.status === 'PAUSED' ? 'Đã tự tạm dừng' : 'Lỗi'}</AlertTitle>
            <AlertDescription className='space-y-1 break-words whitespace-pre-wrap'>
              <p>
                {run.error}
                {run.status === 'FAILED' && (
                  <>
                    {' '}
                    <AccountSettingsLink />
                  </>
                )}
              </p>
              {isSuspicious && (
                <p className='text-xs'>
                  Kiểm tra nguồn, nếu đúng thì chạy lại và tick &ldquo;Bỏ qua cảnh báo an toàn&rdquo;.
                </p>
              )}
            </AlertDescription>
          </Alert>
        </div>
      )}

      <DialogFooter className='flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex flex-wrap items-center gap-2'>
          <Button variant='outline' size='sm' onClick={openDetail}>
            <ExternalLink className='size-4' /> Xem chi tiết
          </Button>
          {!open && (
            <Button variant='ghost' size='sm' onClick={onClose}>
              Đóng
            </Button>
          )}
        </div>
        <DrugSyncRunControls run={run} />
      </DialogFooter>
    </>
  )
}
