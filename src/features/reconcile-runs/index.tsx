import { useState } from 'react'
import { AlertTriangle, Info, Loader2, Play } from 'lucide-react'
import { toast } from 'sonner'
import {
  RECONCILE_MAX_DAYS, RECONCILE_STATUS_LABELS, RECONCILE_TRIGGER_LABELS, previousDayIso, reconcileRangeIssue, useReconcileRuns,
  useRunReconcile, type ReconcileRun, type ReconcileStatus,
} from '@/api/hooks/use-reconcile-runs'
import { useUserLookup } from '@/api/hooks/use-users'
import { useCan } from '@/hooks/use-can'
import { formatIsoDate, todayIso } from '@/lib/format-display'
import { getApiError, isForbiddenError } from '@/lib/get-api-error'
import { cn } from '@/lib/utils'
import { ConfigDrawer } from '@/components/config-drawer'
import { DateInput } from '@/components/date-input'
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ReconcileRunDetailDialog } from './run-detail-dialog'

const ALL = '__all__'
const PAGE_SIZE = 20

const STATUS_CLASS: Record<string, string> = {
  RUNNING: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400',
  SUCCESS: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  FAILED: 'border-destructive/30 bg-destructive/10 text-destructive',
}

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
  })

function duration(run: ReconcileRun): string {
  if (!run.finishedAt) return '—'
  const s = Math.max(0, (Date.parse(run.finishedAt) - Date.parse(run.startedAt)) / 1000)
  return s < 60 ? `${s.toFixed(1)} giây` : `${Math.floor(s / 60)} phút ${Math.round(s % 60)} giây`
}

const daysAgoIso = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Khung "Chạy đối soát ngay": BE chạy đồng bộ, có thể vài chục giây → spinner + khoá nút (chống bấm đúp). */
function RunNowCard() {
  const run = useRunReconcile()
  // BE 19/11 (L6): chỉ tới hôm qua → mặc định 7 ngày kết thúc hôm qua, không cho chọn hôm nay.
  const yesterday = previousDayIso(todayIso())
  const [fromDate, setFromDate] = useState(() => daysAgoIso(7))
  const [toDate, setToDate] = useState(() => yesterday)
  const issue = reconcileRangeIssue(fromDate, toDate, todayIso())

  const submit = async () => {
    if (issue || run.isPending) return
    try {
      const res = await run.mutateAsync({ fromDate, toDate })
      if (res.status === 'FAILED') toast.error(`Đối soát thất bại: ${res.errorMessage ?? 'không rõ lý do'}`)
      else if (res.mismatchCount > 0) toast.warning(`Đối soát xong: phát hiện và đã sửa ${res.mismatchCount} chỗ lệch`)
      else toast.success('Đối soát xong: không có chỗ lệch')
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Không chạy được đối soát')
    }
  }

  return (
    <Card data-tour='reconcile-run-now'>
      <CardHeader>
        <CardTitle>Chạy đối soát ngay</CardTitle>
        <CardDescription>
          So sổ tổng hợp doanh thu với hoá đơn gốc trong khoảng đã chọn (tối đa {RECONCILE_MAX_DAYS} ngày, tới hôm
          qua). Chỗ lệch được tự sửa và ghi lại để xem.
        </CardDescription>
      </CardHeader>
      <CardContent className='flex flex-wrap items-end gap-3'>
        <label className='text-muted-foreground space-y-1 text-sm'>
          <span>Từ ngày</span>
          <DateInput aria-label='Từ ngày đối soát' value={fromDate} onChange={setFromDate} max={yesterday}
            disabled={run.isPending} className='w-40' />
        </label>
        <label className='text-muted-foreground space-y-1 text-sm'>
          <span>Đến ngày</span>
          <DateInput aria-label='Đến ngày đối soát' value={toDate} onChange={setToDate} max={yesterday}
            disabled={run.isPending} className='w-40' />
        </label>
        <Button onClick={submit} disabled={!!issue || run.isPending}>
          {run.isPending ? <Loader2 className='size-4 animate-spin' /> : <Play className='size-4' />}
          {run.isPending ? 'Đang đối soát…' : 'Chạy đối soát'}
        </Button>
        {issue && <p className='text-destructive w-full text-sm'>{issue}</p>}
        {run.isPending && (
          <p className='text-muted-foreground w-full text-sm'>Có thể mất vài giây tới vài chục giây, đừng tắt trang.</p>
        )}
      </CardContent>
    </Card>
  )
}

/**
 * Màn "Đối soát doanh thu" (Đợt 3 BE bổ sung): lịch sử các lần đối soát (tự động hằng đêm / chạy tay), lọc trạng thái
 * và có/không lệch, xem chi tiết chỗ lệch, chạy tay. Chỉ người có `report:reconcile` (ADMIN).
 */
export function ReconcileRuns() {
  const canView = useCan('report:reconcile')
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<ReconcileStatus | undefined>()
  const [mismatch, setMismatch] = useState<'yes' | 'no' | undefined>()
  const [selected, setSelected] = useState<string | undefined>()
  const { data: users } = useUserLookup()
  const userName = (id?: string | null) => (id ? (users?.find((u) => u.id === id)?.fullName ?? '—') : '—')

  const { data, isLoading, isFetching, error } = useReconcileRuns(
    { page, limit: PAGE_SIZE, status, hasMismatch: mismatch === undefined ? undefined : mismatch === 'yes' },
    canView
  )
  const rows = data?.hits ?? []
  const totalPages = data?.totalPages ?? 1

  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div data-tour='reconcile-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Đối soát doanh thu</h2>
          <p className='text-muted-foreground'>Kiểm tra sổ tổng hợp doanh thu có khớp với hoá đơn gốc không.</p>
        </div>
        {!canView ? (
          <ForbiddenNotice what='đối soát doanh thu' />
        ) : (
          <>
            <div data-tour='reconcile-info' className='bg-muted/50 text-muted-foreground flex items-start gap-2 rounded-md border px-3 py-2 text-sm'>
              <Info className='mt-0.5 size-4 shrink-0' />
              <p>
                Hệ thống tự đối soát mỗi đêm. Lần chạy có chỗ lệch vẫn là "Thành công" vì đã tự sửa — các dòng đó được tô
                vàng để kiểm tra; cảnh báo cũng có trong Nhật ký thao tác (sự kiện "Đối soát doanh thu phát hiện lệch").
              </p>
            </div>

            <RunNowCard />

            <div data-tour='reconcile-filters' className='flex flex-wrap items-center gap-2'>
              <Select value={status ?? ALL} onValueChange={(v) => { setStatus(v === ALL ? undefined : (v as ReconcileStatus)); setPage(1) }}>
                <SelectTrigger size='sm' className='h-8 w-40' aria-label='Trạng thái'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Mọi trạng thái</SelectItem>
                  {(Object.keys(RECONCILE_STATUS_LABELS) as ReconcileStatus[]).map((s) => (
                    <SelectItem key={s} value={s}>{RECONCILE_STATUS_LABELS[s]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={mismatch ?? ALL} onValueChange={(v) => { setMismatch(v === ALL ? undefined : (v as 'yes' | 'no')); setPage(1) }}>
                <SelectTrigger size='sm' className='h-8 w-44' aria-label='Có lệch'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Có lệch & không lệch</SelectItem>
                  <SelectItem value='yes'>Chỉ lần có lệch</SelectItem>
                  <SelectItem value='no'>Chỉ lần không lệch</SelectItem>
                </SelectContent>
              </Select>
              {isFetching && !isLoading && <Loader2 className='text-muted-foreground size-4 animate-spin' />}
            </div>

            {error ? (
              isForbiddenError(error) ? (
                <ForbiddenNotice what='đối soát doanh thu' />
              ) : (
                <Alert variant='destructive'>
                  <AlertTitle>Không tải được lịch sử đối soát</AlertTitle>
                  <AlertDescription>{getApiError(error)?.message ?? 'Đã có lỗi xảy ra, vui lòng thử lại.'}</AlertDescription>
                </Alert>
              )
            ) : (
              <div data-tour='reconcile-table' className='overflow-hidden rounded-md border'>
                <Table className='min-w-xl'>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Bắt đầu</TableHead>
                      <TableHead>Cách chạy</TableHead>
                      <TableHead>Khoảng ngày</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className='text-end'>Chỗ lệch</TableHead>
                      <TableHead>Thời gian chạy</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i}>
                          <TableCell colSpan={6}><Skeleton className='h-8 w-full' /></TableCell>
                        </TableRow>
                      ))
                    ) : rows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className='h-24 text-center'>Chưa có lần đối soát nào khớp bộ lọc</TableCell>
                      </TableRow>
                    ) : (
                      rows.map((r) => (
                        <TableRow
                          key={r.id}
                          tabIndex={0}
                          className={cn('cursor-pointer', r.mismatchCount > 0 && 'bg-amber-500/10 hover:bg-amber-500/15')}
                          onClick={() => setSelected(r.id)}
                          onKeyDown={(e) => e.key === 'Enter' && setSelected(r.id)}
                        >
                          <TableCell className='whitespace-nowrap tabular-nums'>{formatDateTime(r.startedAt)}</TableCell>
                          <TableCell>
                            {RECONCILE_TRIGGER_LABELS[r.trigger] ?? r.trigger}
                            {r.trigger === 'MANUAL' && <div className='text-muted-foreground text-xs'>{userName(r.actorId)}</div>}
                          </TableCell>
                          <TableCell className='whitespace-nowrap tabular-nums'>
                            {formatIsoDate(r.fromDate)} – {formatIsoDate(r.toDate)}
                          </TableCell>
                          <TableCell>
                            <Badge variant='outline' className={STATUS_CLASS[r.status]}>
                              {RECONCILE_STATUS_LABELS[r.status as ReconcileStatus] ?? r.status}
                            </Badge>
                            {r.errorMessage && <div className='text-destructive mt-1 max-w-xs text-xs whitespace-normal'>{r.errorMessage}</div>}
                          </TableCell>
                          <TableCell className='text-end tabular-nums'>
                            {r.mismatchCount > 0 ? (
                              <span className='inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400'>
                                <AlertTriangle className='size-4' /> {r.mismatchCount}
                              </span>
                            ) : (
                              0
                            )}
                          </TableCell>
                          <TableCell className='text-muted-foreground'>{duration(r)}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            )}

            {!error && data && data.total > 0 && (
              <div data-tour='reconcile-pagination' className='flex items-center justify-between text-sm'>
                <span className='text-muted-foreground'>{data.total} lần đối soát</span>
                <div className='flex items-center gap-2'>
                  <Button variant='outline' size='sm' disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Trước</Button>
                  <span className='whitespace-nowrap tabular-nums'>Trang {page} / {Math.max(totalPages, 1)}</span>
                  <Button variant='outline' size='sm' disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Sau</Button>
                </div>
              </div>
            )}

            <ReconcileRunDetailDialog runId={selected} onClose={() => setSelected(undefined)} actorName={userName} />
          </>
        )}
      </Main>
    </>
  )
}
