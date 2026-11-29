import { useState } from 'react'
import { Loader2, Play, RefreshCw, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import {
  DRUG_SYNC_KIND_LABELS, DRUG_SYNC_STATUS_LABELS, useCancelDrugSyncRun, useCurrentDrugSyncRun, useDrugSyncRuns,
  useStartDrugSync, type DrugSyncKind, type DrugSyncRun, type DrugSyncStatus,
} from '@/api/hooks/use-drug-sync'
import { useCan } from '@/hooks/use-can'
import { formatDateTime } from '@/lib/format-display'
import { getApiError } from '@/lib/get-api-error'
import { cn } from '@/lib/utils'
import { ConfigDrawer } from '@/components/config-drawer'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ForbiddenNotice } from '@/components/forbidden-notice'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

const PAGE_SIZE = 10

const STATUS_CLASS: Record<DrugSyncStatus, string> = {
  QUEUED: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400',
  FETCHING: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400',
  APPLYING: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400',
  SUCCEEDED: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  FAILED: 'border-destructive/30 bg-destructive/10 text-destructive',
  CANCELLED: 'border-border bg-muted text-muted-foreground',
}

const statusLabel = (s: DrugSyncStatus) => DRUG_SYNC_STATUS_LABELS[s]
const kindLabel = (k: DrugSyncKind) => DRUG_SYNC_KIND_LABELS[k]
const n = (v: number) => v.toLocaleString('vi-VN')

function StatusBadge({ status }: { status: DrugSyncStatus }) {
  return (
    <Badge variant='outline' className={STATUS_CLASS[status]}>
      {statusLabel(status)}
    </Badge>
  )
}

/** Mã lỗi khi tạo/huỷ run → thông báo. 1608 = đang có run chạy. */
function toastStartError(error: unknown) {
  const e = getApiError(error)
  if (e?.code === 'DRUG_SYNC_IN_PROGRESS' || String(e?.code) === '1608') {
    toast.warning('Đang có đợt đồng bộ chạy, vui lòng chờ xong rồi thử lại')
  } else if (e?.code === 'DRUG_SOURCE_UNAVAILABLE') {
    toast.error('Không kết nối được nguồn CSDL Dược, thử lại sau')
  } else {
    toast.error(e?.message ?? 'Không tạo được đợt đồng bộ, vui lòng thử lại')
  }
}

function Metrics({ run }: { run: DrugSyncRun }) {
  const items: [string, number][] = [
    ['Tổng', run.total], ['Thêm mới', run.inserted], ['Cập nhật', run.updated], ['Không đổi', run.unchanged],
    ['Gắn vào thuốc tự thêm', run.promoted], ['Xung đột', run.conflicts], ['Ngừng hiệu lực', run.deactivated],
    ['Id trùng đã lọc', run.duplicates],
  ]
  return (
    <dl className='grid grid-cols-2 gap-3 text-sm sm:grid-cols-4 lg:grid-cols-8'>
      {items.map(([label, v]) => (
        <div key={label}>
          <dt className='text-muted-foreground text-xs'>{label}</dt>
          <dd className='font-semibold tabular-nums'>{n(v)}</dd>
        </div>
      ))}
    </dl>
  )
}

function CurrentRunCard({ run }: { run: DrugSyncRun }) {
  const cancel = useCancelDrugSyncRun()
  const percent = run.pagesTotal > 0 ? Math.min(100, Math.round((run.pagesDone / run.pagesTotal) * 100)) : 0
  const doCancel = () =>
    cancel.mutate(run.id, {
      onSuccess: () => toast.info('Đã gửi yêu cầu huỷ đợt đồng bộ'),
      onError: (e) => toast.error(getApiError(e)?.message ?? 'Không huỷ được đợt đồng bộ'),
    })
  return (
    <Card data-tour='drug-sync-current'>
      <CardHeader className='flex-row items-start justify-between gap-2'>
        <div className='space-y-1.5'>
          <CardTitle className='flex items-center gap-2'>
            <Loader2 className='size-4 animate-spin' /> Đang đồng bộ: {kindLabel(run.kind)}
            <StatusBadge status={run.status} />
          </CardTitle>
          <CardDescription>
            Bắt đầu {run.startedAt ? formatDateTime(run.startedAt) : '—'}. Chạy nền ở máy chủ nên có thể rời trang, quay
            lại vẫn thấy tiến độ.
          </CardDescription>
        </div>
        <Button variant='outline' size='sm' onClick={doCancel} disabled={cancel.isPending}>
          <XCircle className='size-4' /> Huỷ
        </Button>
      </CardHeader>
      <CardContent className='space-y-4'>
        <div className='space-y-1'>
          <div
            role='progressbar'
            aria-valuemin={0}
            aria-valuemax={run.pagesTotal}
            aria-valuenow={run.pagesDone}
            className='bg-muted h-2 overflow-hidden rounded-full'
          >
            <div className='bg-primary h-full transition-all' style={{ width: `${percent}%` }} />
          </div>
          <p className='text-muted-foreground text-xs tabular-nums'>
            Trang {n(run.pagesDone)} / {run.pagesTotal > 0 ? n(run.pagesTotal) : '?'}
            {run.pagesTotal > 0 && ` (${percent}%)`}
          </p>
        </div>
        <Metrics run={run} />
      </CardContent>
    </Card>
  )
}

function StartCard({ busy }: { busy: boolean }) {
  const start = useStartDrugSync()
  const [confirmFull, setConfirmFull] = useState(false)
  const [force, setForce] = useState(false)
  const [limitText, setLimitText] = useState('')
  const limit = Number(limitText)
  const limitInvalid = limitText.trim() !== '' && (!Number.isInteger(limit) || limit < 1)

  const run = (kind: DrugSyncKind, withForce = false) =>
    start.mutate(
      {
        kind,
        ...(withForce ? { force: true } : {}),
        ...(kind !== 'UNITS' && limitText.trim() !== '' ? { limit } : {}),
      },
      {
        onSuccess: () => {
          setConfirmFull(false)
          setForce(false)
          toast.success(`Đã bắt đầu đồng bộ ${kindLabel(kind).toLowerCase()}`)
        },
        onError: (e) => {
          setConfirmFull(false)
          toastStartError(e)
        },
      }
    )
  const disabled = busy || start.isPending || limitInvalid

  return (
    <Card data-tour='drug-sync-actions'>
      <CardHeader>
        <CardTitle>Đồng bộ từ CSDL Dược Quốc gia</CardTitle>
        <CardDescription>Mỗi lúc chỉ chạy một đợt. Đợt chạy nền, xem tiến độ ngay trên trang này.</CardDescription>
      </CardHeader>
      <CardContent className='space-y-3'>
        <div className='space-y-1'>
          <Label htmlFor='drug-sync-limit'>Giới hạn số thuốc (để thử, bỏ trống = không giới hạn)</Label>
          <Input
            id='drug-sync-limit'
            inputMode='numeric'
            placeholder='VD: 100'
            value={limitText}
            onChange={(e) => setLimitText(e.target.value)}
            aria-invalid={limitInvalid}
            className='h-8 w-40'
          />
          {limitInvalid && <p className='text-destructive text-xs'>Nhập số nguyên dương</p>}
          <p className='text-muted-foreground text-xs'>Áp dụng cho đồng bộ đầy đủ / thay đổi gần đây, không áp dụng cho đơn vị tính.</p>
        </div>
        <div className='flex flex-wrap gap-2'>
        <Button onClick={() => setConfirmFull(true)} disabled={disabled}>
          <Play className='size-4' /> Đồng bộ đầy đủ
        </Button>
        <Button variant='outline' onClick={() => run('INCREMENTAL')} disabled={disabled}>
          <RefreshCw className='size-4' /> Đồng bộ thay đổi gần đây
        </Button>
        <Button variant='outline' onClick={() => run('UNITS')} disabled={disabled}>
          <RefreshCw className='size-4' /> Đồng bộ đơn vị tính
        </Button>
        </div>
      </CardContent>
      <ConfirmDialog
        open={confirmFull}
        onOpenChange={(o) => !o && !start.isPending && (setConfirmFull(false), setForce(false))}
        title='Đồng bộ đầy đủ danh mục thuốc'
        desc={
          <span className='space-y-3'>
            <span className='block'>
              Tải lại toàn bộ danh mục thuốc từ CSDL Dược; có thể mất nhiều phút. Thuốc không còn trên nguồn sẽ chuyển
              ngừng hiệu lực.
            </span>
            <label className='flex items-start gap-2 text-sm'>
              <Checkbox checked={force} onCheckedChange={(v) => setForce(v === true)} className='mt-0.5' />
              <span>Bỏ qua cảnh báo an toàn (ép chạy dù nghi nguồn trả thiếu dữ liệu)</span>
            </label>
          </span>
        }
        confirmText='Bắt đầu đồng bộ'
        isLoading={start.isPending}
        handleConfirm={() => run('FULL', force)}
      />
    </Card>
  )
}

function RunDetailDialog({ run, onClose }: { run: DrugSyncRun | null; onClose: () => void }) {
  return (
    <Dialog open={!!run} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='max-h-[85vh] overflow-y-auto sm:max-w-3xl'>
        {run && (
          <>
            <DialogHeader className='text-start'>
              <DialogTitle className='flex items-center gap-2'>
                Đợt đồng bộ {kindLabel(run.kind).toLowerCase()} <StatusBadge status={run.status} />
              </DialogTitle>
              <DialogDescription>
                {run.startedAt ? formatDateTime(run.startedAt) : '—'}
                {run.finishedAt && ` → ${formatDateTime(run.finishedAt)}`}
                {run.force ? ' · ép chạy' : ''}
                {run.limit ? ` · giới hạn ${n(run.limit)} thuốc` : ''}
              </DialogDescription>
            </DialogHeader>
            <Metrics run={run} />
            <p className='text-muted-foreground text-xs tabular-nums'>
              Trang {n(run.pagesDone)} / {n(run.pagesTotal)}
            </p>
            {run.error && (
              <Alert variant='destructive'>
                <AlertTitle>Lỗi</AlertTitle>
                <AlertDescription className='break-words whitespace-pre-wrap'>{run.error}</AlertDescription>
              </Alert>
            )}
            <div className='space-y-1'>
              <h4 className='text-sm font-medium'>Cảnh báo ({run.warnings.length})</h4>
              {run.warnings.length === 0 ? (
                <p className='text-muted-foreground text-sm'>Không có cảnh báo.</p>
              ) : (
                <ul className='max-h-64 list-disc space-y-1 overflow-y-auto ps-5 text-sm'>
                  {run.warnings.map((w, i) => (
                    <li key={i} className='break-words'>{w}</li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function RunsTable({ activeId }: { activeId?: string }) {
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<DrugSyncRun | null>(null)
  const { data, isLoading, error } = useDrugSyncRuns(page, PAGE_SIZE)
  const rows = data?.hits ?? []
  const totalPages = Math.max(data?.totalPages ?? 1, 1)

  if (error) {
    return (
      <Alert variant='destructive'>
        <AlertTitle>Không tải được lịch sử đồng bộ</AlertTitle>
        <AlertDescription>{getApiError(error)?.message ?? 'Đã có lỗi xảy ra, vui lòng thử lại.'}</AlertDescription>
      </Alert>
    )
  }
  return (
    <div data-tour='drug-sync-history' className='space-y-3'>
      <h3 className='text-lg font-semibold'>Lịch sử đồng bộ</h3>
      <div className='overflow-hidden rounded-md border'>
        <Table className='min-w-xl'>
          <TableHeader>
            <TableRow>
              <TableHead>Bắt đầu</TableHead>
              <TableHead>Loại</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className='text-end'>Tổng</TableHead>
              <TableHead className='text-end'>Thêm / Cập nhật</TableHead>
              <TableHead className='text-end'>Xung đột</TableHead>
              <TableHead className='text-end'>Cảnh báo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={7}><Skeleton className='h-8 w-full' /></TableCell>
                </TableRow>
              ))
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className='h-24 text-center'>Chưa có đợt đồng bộ nào</TableCell>
              </TableRow>
            ) : (
              rows.map((r) => (
                <TableRow
                  key={r.id}
                  tabIndex={0}
                  className={cn('cursor-pointer', r.id === activeId && 'bg-sky-500/5')}
                  onClick={() => setSelected(r)}
                  onKeyDown={(e) => e.key === 'Enter' && setSelected(r)}
                >
                  <TableCell className='whitespace-nowrap tabular-nums'>
                    {r.startedAt ?? r.createdAt ? formatDateTime((r.startedAt ?? r.createdAt)!) : '—'}
                  </TableCell>
                  <TableCell>{kindLabel(r.kind)}</TableCell>
                  <TableCell>
                    <StatusBadge status={r.status} />
                    {r.error && <div className='text-destructive mt-1 line-clamp-2 max-w-xs text-xs'>{r.error}</div>}
                  </TableCell>
                  <TableCell className='text-end tabular-nums'>{n(r.total)}</TableCell>
                  <TableCell className='text-end tabular-nums'>{n(r.inserted)} / {n(r.updated)}</TableCell>
                  <TableCell className='text-end tabular-nums'>{n(r.conflicts)}</TableCell>
                  <TableCell className='text-end tabular-nums'>{r.warnings.length}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      {data && data.total > 0 && (
        <div className='flex items-center justify-between text-sm'>
          <span className='text-muted-foreground'>{data.total} đợt</span>
          <div className='flex items-center gap-2'>
            <Button variant='outline' size='sm' disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Trước</Button>
            <span className='tabular-nums'>Trang {page} / {totalPages}</span>
            <Button variant='outline' size='sm' disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Sau</Button>
          </div>
        </div>
      )}
      <RunDetailDialog run={selected} onClose={() => setSelected(null)} />
    </div>
  )
}

/**
 * Màn "Đồng bộ CSDL Dược": tạo run (đầy đủ / thay đổi gần đây / đơn vị tính), tiến độ run đang chạy (lấy từ server,
 * poll 3 giây) và lịch sử run. Chỉ người có `drug:sync` (SUPER_ADMIN).
 */
export function DrugSync() {
  const canSync = useCan('drug:sync')
  const { data: current } = useCurrentDrugSyncRun(canSync)

  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div data-tour='drug-sync-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Đồng bộ CSDL Dược</h2>
          <p className='text-muted-foreground'>Cập nhật danh mục thuốc và đơn vị tính từ CSDL Dược Quốc gia.</p>
        </div>
        {!canSync ? (
          <ForbiddenNotice what='đồng bộ CSDL Dược' />
        ) : (
          <>
            <StartCard busy={!!current} />
            {current && <CurrentRunCard run={current} />}
            <RunsTable activeId={current?.id} />
          </>
        )}
      </Main>
    </>
  )
}
