import { useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useCurrentDrugSyncRun, useDrugSyncRuns } from '@/api/hooks/use-drug-sync'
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
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatSyncNum, runKindLabel } from './components/drug-sync-errors'
import { DrugSyncStatusBadge } from './components/drug-sync-progress'
import { RunDetailDialog } from './run-detail/run-detail-dialog'

const PAGE_SIZE = 10

function RunsTable({
  activeId,
  hasOpenRun,
  selectedRunId,
  onSelectRun,
}: {
  activeId?: string
  hasOpenRun: boolean
  selectedRunId: string | null
  onSelectRun: (runId: string | null) => void
}) {
  const [page, setPage] = useState(1)
  const { data, isLoading, error } = useDrugSyncRuns(page, PAGE_SIZE, true, hasOpenRun)
  const rows = data?.hits ?? []
  const totalPages = Math.max(data?.totalPages ?? 1, 1)
  const latestDrugRun = rows.find((r) => r.kind !== 'UNITS' && !r.parentRunId)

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
      <div className='overflow-x-auto rounded-md border'>
        <Table className='min-w-4xl'>
          <TableHeader>
            <TableRow>
              <TableHead>Bắt đầu</TableHead>
              <TableHead>Loại</TableHead>
              <TableHead>Trạng thái</TableHead>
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
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={9}>
                    <Skeleton className='h-8 w-full' />
                  </TableCell>
                </TableRow>
              ))
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className='text-muted-foreground h-24 text-center'>
                  Chưa có đợt đồng bộ nào
                </TableCell>
              </TableRow>
            ) : (
              rows.map((r) => {
                const conflictTotal = r.conflictsNew + r.conflictsCarried + r.conflictsAutoClosed
                return (
                  <TableRow
                    key={r.id}
                    tabIndex={0}
                    className={cn('cursor-pointer', r.id === activeId && 'bg-sky-500/5')}
                    onClick={() => onSelectRun(r.id)}
                    onKeyDown={(e) => e.key === 'Enter' && onSelectRun(r.id)}
                  >
                    <TableCell className='whitespace-nowrap tabular-nums'>
                      {r.startedAt ?? r.createdAt ? formatDateTime((r.startedAt ?? r.createdAt)!) : '—'}
                    </TableCell>
                    <TableCell>{runKindLabel(r)}</TableCell>
                    <TableCell>
                      <DrugSyncStatusBadge status={r.status} />
                      {r.error && <div className='text-destructive mt-1 line-clamp-2 max-w-xs text-xs'>{r.error}</div>}
                    </TableCell>
                    <TableCell className='text-end tabular-nums'>{formatSyncNum(r.total)}</TableCell>
                    <TableCell className='text-end tabular-nums'>{formatSyncNum(r.inserted)}</TableCell>
                    <TableCell className='text-end tabular-nums'>{formatSyncNum(r.updated)}</TableCell>
                    <TableCell className='text-end tabular-nums'>{formatSyncNum(r.deactivated)}</TableCell>
                    <TableCell className='text-end tabular-nums'>
                      {r.kind === 'UNITS' ? '—' : formatSyncNum(conflictTotal || r.conflicts)}
                    </TableCell>
                    <TableCell className='text-end tabular-nums'>{formatSyncNum(r.warnings.length)}</TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      {data && data.total > 0 && (
        <div className='flex items-center justify-between text-sm'>
          <span className='text-muted-foreground tabular-nums'>{formatSyncNum(data.total)} đợt</span>
          <div className='flex items-center gap-2'>
            <Button variant='outline' size='sm' disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Trước
            </Button>
            <span className='tabular-nums'>
              Trang {page} / {totalPages}
            </span>
            <Button variant='outline' size='sm' disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Sau
            </Button>
          </div>
        </div>
      )}

      <RunDetailDialog
        runId={selectedRunId}
        latestDrugRunId={latestDrugRun?.id}
        onClose={() => onSelectRun(null)}
        onSelectRun={(id) => onSelectRun(id)}
      />
    </div>
  )
}

/**
 * Màn "Lịch sử đồng bộ": xem danh sách đợt đồng bộ thuốc/đơn vị tính và mở dialog chi tiết (thuốc đã ghi + xung đột).
 * Quyền xem: `drug:conflict:read`. Nút đồng bộ nằm ở Danh sách thuốc / Đơn vị CSDL Dược / Ghép mã thuốc.
 */
export function DrugSync() {
  const canView = useCan('drug:conflict:read')
  const { data: current } = useCurrentDrugSyncRun(canView)
  const { run: selectedRunId } = useSearch({ from: '/_authenticated/drug-sync/' })
  const navigate = useNavigate({ from: '/drug-sync' })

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
          <RunsTable
            activeId={current?.id}
            hasOpenRun={!!current}
            selectedRunId={selectedRunId ?? null}
            onSelectRun={setSelectedRun}
          />
        )}
      </Main>
    </>
  )
}
