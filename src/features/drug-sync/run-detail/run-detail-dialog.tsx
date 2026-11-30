import { useState } from 'react'
import { isDrugSyncOpen, useDrugSyncRun, type DrugSyncItemAction } from '@/api/hooks/use-drug-sync'
import { formatDateTime } from '@/lib/format-display'
import { getApiError } from '@/lib/get-api-error'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { formatSyncNum, runKindLabel } from '../components/drug-sync-errors'
import { DrugSyncProgress, DrugSyncRunControls, DrugSyncStatusBadge } from '../components/drug-sync-progress'
import { RunConflictsSection } from './run-conflicts-section'
import { RunItemsSection } from './run-items-section'
import { RunMetricsGrid } from './run-metrics-grid'

interface RunDetailDialogProps {
  runId: string | null
  latestDrugRunId?: string | null
  onClose: () => void
  onSelectRun: (runId: string) => void
}

/** Dialog chi tiết đợt đồng bộ (mở rộng từ RunDetailDialog cũ, gắn với search param `?run=<id>` trên `/drug-sync`). */
export function RunDetailDialog({ runId: runIdProp, latestDrugRunId, onClose, onSelectRun }: RunDetailDialogProps) {
  // Giữ runId cuối để nội dung không nháy lỗi trong animation đóng.
  const [lastRunId, setLastRunId] = useState<string | null>(runIdProp)
  if (runIdProp && runIdProp !== lastRunId) setLastRunId(runIdProp)
  const runId = runIdProp ?? lastRunId
  const { data: run, isLoading, error, refetch } = useDrugSyncRun(runId, !!runIdProp)
  const [actionState, setActionState] = useState<{ runId: string | null; action?: DrugSyncItemAction }>({
    runId: null,
  })
  const selectedAction = actionState.runId === runId ? actionState.action : undefined
  const setSelectedAction = (action: DrugSyncItemAction | undefined) => setActionState({ runId, action })

  const open = !!run && isDrugSyncOpen(run.status)

  return (
    <Dialog open={!!runIdProp} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='max-h-[90vh] w-[calc(100vw-1rem)] max-w-none overflow-y-auto sm:max-w-6xl'>
        {isLoading ? (
          <div className='space-y-4 py-4'>
            <Skeleton className='h-7 w-72' />
            <Skeleton className='h-24 w-full' />
            <Skeleton className='h-48 w-full' />
          </div>
        ) : !runIdProp && !run ? null : error || !run ? (
          <Alert variant='destructive'>
            <AlertTitle>Không tải được chi tiết đợt đồng bộ</AlertTitle>
            <AlertDescription>{getApiError(error)?.message ?? 'Đợt đồng bộ không tồn tại.'}</AlertDescription>
          </Alert>
        ) : (
          <div className='space-y-5'>
            <div className='flex flex-wrap items-start justify-between gap-3 pe-6'>
              <DialogHeader className='text-start'>
                <DialogTitle className='flex flex-wrap items-center gap-2'>
                  <span>Đợt đồng bộ {runKindLabel(run).toLowerCase()}</span>
                  <DrugSyncStatusBadge status={run.status} />
                </DialogTitle>
                <DialogDescription className='flex flex-wrap items-center gap-x-2 gap-y-1'>
                  <span>
                    {run.startedAt ? formatDateTime(run.startedAt) : '—'}
                    {run.finishedAt ? ` → ${formatDateTime(run.finishedAt)}` : ''}
                  </span>
                  {run.pausedAt && <span>· Tạm dừng lúc {formatDateTime(run.pausedAt)}</span>}
                  {run.force && <span>· ép chạy</span>}
                  {run.limit && <span>· giới hạn {formatSyncNum(run.limit)} thuốc</span>}
                  {run.parentRunId && (
                    <button
                      type='button'
                      className='text-primary underline'
                      onClick={() => onSelectRun(run.parentRunId!)}
                    >
                      · Xem đợt thuốc cha
                    </button>
                  )}
                  {run.children.map((child) => (
                    <button
                      key={child.id}
                      type='button'
                      className='text-primary underline'
                      onClick={() => onSelectRun(child.id)}
                    >
                      · Xem đợt đơn vị tính kèm theo
                    </button>
                  ))}
                </DialogDescription>
              </DialogHeader>
              {open && <DrugSyncRunControls run={run} />}
            </div>

            {open && <DrugSyncProgress run={run} />}

            <RunMetricsGrid run={run} selectedAction={selectedAction} onSelectAction={setSelectedAction} />

            <Separator />

            <RunItemsSection key={`items-${run.id}`} run={run} action={selectedAction} onActionChange={setSelectedAction} />

            {run.kind !== 'UNITS' && (
              <>
                <Separator />
                <RunConflictsSection
                  key={`conflicts-${run.id}`}
                  run={run}
                  latestDrugRunId={run.latestDrugRunId ?? latestDrugRunId}
                  onOpenRun={onSelectRun}
                  onRefetchRun={() => void refetch()}
                />
              </>
            )}

            <Separator />

            {run.error && (
              <Alert variant='destructive'>
                <AlertTitle>Lỗi</AlertTitle>
                <AlertDescription className='break-words whitespace-pre-wrap'>{run.error}</AlertDescription>
              </Alert>
            )}

            <section className='space-y-1.5'>
              <h4 className='text-sm font-semibold'>Cảnh báo ({run.warnings.length})</h4>
              {run.duplicates > 0 && (
                <p className='text-muted-foreground text-xs'>
                  Đã lọc {formatSyncNum(run.duplicates)} id trùng trên nguồn.
                </p>
              )}
              {run.warnings.length === 0 ? (
                <p className='text-muted-foreground text-sm'>Không có cảnh báo.</p>
              ) : (
                <ul className='max-h-56 list-disc space-y-1 overflow-y-auto ps-5 text-sm'>
                  {run.warnings.map((w, i) => (
                    <li key={i} className='break-words'>
                      {w}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
