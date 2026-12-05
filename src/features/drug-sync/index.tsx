import { useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import {
  useCurrentDrugSyncRun,
  useDrugSyncRuns,
  type DrugSyncRun,
  type DrugSyncScope,
  type DrugSyncStatus,
} from '@/api/hooks/use-drug-sync'
import { useCan } from '@/hooks/use-can'
import { formatDateTime } from '@/lib/format-display'
import { getApiError } from '@/lib/get-api-error'
import { cn } from '@/lib/utils'
import { ConfigDrawer } from '@/components/config-drawer'
import { ForbiddenNotice } from '@/components/forbidden-notice'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AccountSettingsLink } from './components/account-settings-button'
import { CONFLICT_LIVE_HINT, formatSyncNum, isConflictCountLive, pendingConflictCount, runKindLabel } from './components/drug-sync-errors'
import { DrugSyncStatusBadge } from './components/drug-sync-progress'
import { RunDetailDialog } from './run-detail/run-detail-dialog'

const PAGE_SIZE = 10
type HistoryTab = 'ALL' | DrugSyncScope

export function RunRowsTable({
  rows,
  isLoading,
  emptyText,
  activeId,
  onSelectRun,
}: {
  rows: DrugSyncRun[]
  isLoading: boolean
  emptyText: string
  activeId?: string
  onSelectRun: (runId: string) => void
}) {
  return (
    <div className='overflow-x-auto rounded-md border'>
      <Table className='min-w-5xl'>
        <TableHeader>
          <TableRow>
            <TableHead>Bắt đầu</TableHead>
            <TableHead>Loại</TableHead>
            <TableHead>Trạng thái</TableHead>
            <TableHead className='min-w-48'>Lỗi</TableHead>
            <TableHead className='text-end'>Tổng</TableHead>
            <TableHead className='text-end'>Thêm mới</TableHead>
            <TableHead className='text-end'>Cập nhật</TableHead>
            <TableHead className='text-end'>Ngừng hiệu lực</TableHead>
            <TableHead className='text-end'>Xung đột</TableHead>
            <TableHead className='text-end'>Cảnh báo</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <TableRow key={i}>
                <TableCell colSpan={10}>
                  <Skeleton className='h-8 w-full' />
                </TableCell>
              </TableRow>
            ))
          ) : rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={10} className='text-muted-foreground h-16 text-center text-sm'>
                {emptyText}
              </TableCell>
            </TableRow>
          ) : (
            rows.map((r) => {
              return (
                <TableRow
                  key={r.id}
                  tabIndex={0}
                  className={cn('cursor-pointer', r.id === activeId && 'bg-sky-500/5')}
                  onClick={() => onSelectRun(r.id)}
                  onKeyDown={(e) => e.key === 'Enter' && onSelectRun(r.id)}
                >
                  <TableCell className='whitespace-nowrap tabular-nums'>
                    {r.startedAt ?? r.createdAt ? formatDateTime((r.startedAt ?? r.createdAt)!) : '-'}
                  </TableCell>
                  <TableCell>{runKindLabel(r)}</TableCell>
                  <TableCell>
                    <DrugSyncStatusBadge status={r.status} />
                  </TableCell>
                  <TableCell className='max-w-sm min-w-48 align-top whitespace-normal'>
                    {r.error || r.status === 'FAILED' ? (
                      <span className='text-destructive text-xs break-words whitespace-pre-wrap'>
                        {r.error}
                        {r.status === 'FAILED' && (
                          <>
                            {r.error ? ' ' : ''}
                            <AccountSettingsLink />
                          </>
                        )}
                      </span>
                    ) : (
                      <span className='text-muted-foreground'>-</span>
                    )}
                  </TableCell>
                  <TableCell className='text-end tabular-nums'>{formatSyncNum(r.total)}</TableCell>
                  <TableCell className='text-end tabular-nums'>{formatSyncNum(r.inserted)}</TableCell>
                  <TableCell className='text-end tabular-nums'>{formatSyncNum(r.updated)}</TableCell>
                  <TableCell className='text-end tabular-nums'>{formatSyncNum(r.deactivated)}</TableCell>
                  <TableCell
                    className='text-end tabular-nums'
                    title={r.kind !== 'UNITS' && isConflictCountLive(r) ? CONFLICT_LIVE_HINT : undefined}
                  >
                    {r.kind === 'UNITS' ? '-' : formatSyncNum(pendingConflictCount(r))}
                  </TableCell>
                  <TableCell className='text-end tabular-nums'>{formatSyncNum(r.warnings.length)}</TableCell>
                </TableRow>
              )
            })
          )}
        </TableBody>
      </Table>
    </div>
  )
}

function RunsHistoryContent({
  activeId,
  currentStatus,
  selectedRunId,
  onSelectRun,
}: {
  activeId?: string
  currentStatus?: DrugSyncStatus
  selectedRunId: string | null
  onSelectRun: (runId: string | null) => void
}) {
  const [tab, setTab] = useState<HistoryTab>('ALL')
  const [pageState, setPageState] = useState<{ tab: HistoryTab; page: number }>({ tab: 'ALL', page: 1 })
  const page = pageState.tab === tab ? pageState.page : 1
  const setPage = (next: number | ((prev: number) => number)) =>
    setPageState((prev) => {
      const current = prev.tab === tab ? prev.page : 1
      return { tab, page: typeof next === 'function' ? next(current) : next }
    })

  // Không có đợt mở: không poll; PAUSED: 15s; đang chạy: 3s.
  const pollInterval = !currentStatus ? false : currentStatus === 'PAUSED' ? 15000 : 3000

  const scope: DrugSyncScope | undefined = tab === 'ALL' ? undefined : tab

  // Khối trên: các đợt đang tiến hành hoặc tạm dừng.
  const openQuery = useDrugSyncRuns(1, 20, { enabled: true, poll: pollInterval, scope, bucket: 'OPEN' })
  // Khối dưới: các đợt đã kết thúc (thành công / đã dừng / thất bại), xếp đúng thứ tự thời gian bắt đầu mới nhất.
  const finishedQuery = useDrugSyncRuns(page, PAGE_SIZE, { enabled: true, poll: pollInterval, scope, bucket: 'FINISHED' })

  const openRows = openQuery.data?.hits ?? []
  const finishedRows = finishedQuery.data?.hits ?? []
  const totalPages = Math.max(finishedQuery.data?.totalPages ?? 1, 1)
  const error = openQuery.error ?? finishedQuery.error

  return (
    <div data-tour='drug-sync-history' className='space-y-4'>
      <Tabs value={tab} onValueChange={(v) => setTab(v as HistoryTab)}>
        <TabsList>
          <TabsTrigger value='ALL'>Tất cả</TabsTrigger>
          <TabsTrigger value='DRUGS'>Thuốc</TabsTrigger>
          <TabsTrigger value='UNITS'>Đơn vị tính</TabsTrigger>
        </TabsList>
      </Tabs>

      {error ? (
        <Alert variant='destructive'>
          <AlertTitle>Không tải được lịch sử đồng bộ</AlertTitle>
          <AlertDescription>{getApiError(error)?.message ?? 'Đã có lỗi xảy ra, vui lòng thử lại.'}</AlertDescription>
        </Alert>
      ) : (
        <div className='space-y-4 rounded-lg border p-4'>
          <section className='space-y-2'>
            <div className='flex items-center gap-2'>
              <h3 className='text-sm font-semibold'>Đang tiến hành &amp; Tạm dừng</h3>
              {openRows.length > 0 && (
                <Badge variant='secondary' className='tabular-nums'>
                  {openRows.length}
                </Badge>
              )}
            </div>
            <RunRowsTable
              rows={openRows}
              isLoading={openQuery.isLoading}
              emptyText='Không có đợt nào đang tiến hành hoặc tạm dừng.'
              activeId={activeId}
              onSelectRun={(id) => onSelectRun(id)}
            />
          </section>

          <section className='space-y-2.5'>
            <div className='flex items-center justify-between gap-2'>
              <h3 className='text-sm font-semibold'>Đã kết thúc (Thành công / Đã dừng / Thất bại)</h3>
              {finishedQuery.data && (
                <span className='text-muted-foreground text-xs tabular-nums'>
                  {formatSyncNum(finishedQuery.data.total)} đợt
                </span>
              )}
            </div>
            <RunRowsTable
              rows={finishedRows}
              isLoading={finishedQuery.isLoading}
              emptyText='Chưa có đợt đồng bộ nào đã kết thúc.'
              onSelectRun={(id) => onSelectRun(id)}
            />

            {finishedQuery.data && finishedQuery.data.total > 0 && (
              <div className='flex items-center justify-between text-sm'>
                <span className='text-muted-foreground tabular-nums'>
                  {formatSyncNum(finishedQuery.data.total)} đợt
                </span>
                <div className='flex items-center gap-2'>
                  <Button variant='outline' size='sm' disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    Trước
                  </Button>
                  <span className='whitespace-nowrap tabular-nums'>
                    Trang {page} / {totalPages}
                  </span>
                  <Button
                    variant='outline'
                    size='sm'
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Sau
                  </Button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      <RunDetailDialog
        runId={selectedRunId}
        onClose={() => onSelectRun(null)}
        onSelectRun={(id) => onSelectRun(id)}
      />
    </div>
  )
}

/**
 * Màn "Lịch sử đồng bộ": lọc theo Tất cả / Thuốc / Đơn vị tính, tách khối Đang tiến hành & Tạm dừng ở trên và
 * khối Đã kết thúc ở dưới (giữ đúng thứ tự thời gian khi một đợt kết thúc chuyển xuống).
 */
export function DrugSync() {
  const canView = useCan('drug:conflict:read')
  const { data: current } = useCurrentDrugSyncRun(canView)
  const { run: selectedRunId } = useSearch({ from: '/_authenticated/drug-sync/' })
  const navigate = useNavigate({ from: '/drug-sync/' })

  const setSelectedRun = (id: string | null) => {
    void navigate({
      search: (prev) => ({ ...prev, run: id ?? undefined }),
      replace: !id,
    })
  }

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
          <h2 className='text-2xl font-bold tracking-tight'>Lịch sử đồng bộ</h2>
          <p className='text-muted-foreground'>Các đợt đồng bộ thuốc và đơn vị tính từ CSDL Dược Quốc gia.</p>
        </div>
        {!canView ? (
          <ForbiddenNotice what='lịch sử đồng bộ CSDL Dược' />
        ) : (
          <RunsHistoryContent
            activeId={current?.id}
            currentStatus={current?.status}
            selectedRunId={selectedRunId ?? null}
            onSelectRun={setSelectedRun}
          />
        )}
      </Main>
    </>
  )
}
