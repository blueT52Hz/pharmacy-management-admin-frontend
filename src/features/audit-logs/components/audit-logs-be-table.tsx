import { memo, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { flexRender, getCoreRowModel, useReactTable, type Row } from '@tanstack/react-table'
import { toBeAuditAction, type AuditLog } from '@/api/contract'
import { auditFeedKey, auditSearchIssue, useAuditLogFeed, type AuditLogBeFilter } from '@/api/hooks/use-audit-logs'
import { useBranches } from '@/api/hooks/use-branches'
import { getApiError, isForbiddenError } from '@/lib/get-api-error'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { ForbiddenNotice } from '@/components/forbidden-notice'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { AuditLogDetailSheet } from './audit-log-detail-sheet'
import { auditLogsColumns as columns, BranchNamesContext } from './audit-logs-columns'
import { AuditLogsBeToolbar } from './audit-logs-be-toolbar'

const route = getRouteApi('/_authenticated/audit-logs/')

const EMPTY_ROWS: AuditLog[] = []

/**
 * BE 1506: chi nhánh ngoài phạm vi người gọi. `toFeApiError` đổi mã số BE sang tên (`be-error-code-names`) nên phải
 * so với tên — so với số 1506 như trước thì không bao giờ khớp.
 */
const OUT_OF_SCOPE_CODE = 'BRANCH_ACCESS_DENIED'

/** URL `action` cũ (deactivate|activate|override) → giá trị Select BE (status_change); lạ → bỏ. */
const normalizeAction = (v: unknown) => {
  const be = typeof v === 'string' ? toBeAuditAction(v) : undefined
  return be?.toLowerCase()
}

// Cấu hình ngoài component để tham chiếu ổn định (useTableUrlState memo theo mảng này).
const URL_COLUMN_FILTERS = [
  { columnId: 'entityType', searchKey: 'entityType', type: 'string' as const },
  { columnId: 'action', searchKey: 'action', type: 'string' as const, deserialize: normalizeAction },
  { columnId: 'branchIds', searchKey: 'branchIds', type: 'array' as const },
  { columnId: 'q', searchKey: 'q', type: 'string' as const },
  { columnId: 'event', searchKey: 'event', type: 'array' as const },
  { columnId: 'severity', searchKey: 'severity', type: 'string' as const },
  { columnId: 'actorId', searchKey: 'actorId', type: 'string' as const },
  { columnId: 'fromDate', searchKey: 'fromDate', type: 'string' as const },
  { columnId: 'toDate', searchKey: 'toDate', type: 'string' as const },
]

/**
 * Bảng nhật ký chế độ BE: phân trang con trỏ ("Tải thêm"), lọc đọc từ URL (F5 giữ lọc). Đổi lọc → key hook mới
 * nên danh sách tự reset về đầu. Bấm dòng mở sheet chi tiết trước/sau.
 */
export function AuditLogsBeTable() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const [selected, setSelected] = useState<AuditLog | null>(null)

  const { columnFilters, onColumnFiltersChange } = useTableUrlState({
    search,
    navigate,
    globalFilter: { enabled: false },
    columnFilters: URL_COLUMN_FILTERS,
  })

  const value = (id: string) => (columnFilters.find((f) => f.id === id)?.value as string | undefined) || undefined
  const fromDate = value('fromDate')
  const toDate = value('toDate')
  // Khoảng ngày đảo (từ > đến) → bỏ qua cả hai thay vì gửi lên cho BE từ chối.
  const rangeOk = !(fromDate && toDate && fromDate > toDate)

  const branchIds = columnFilters.find((f) => f.id === 'branchIds')?.value as string[] | undefined
  const events = columnFilters.find((f) => f.id === 'event')?.value as string[] | undefined
  const severityRaw = value('severity')
  const severity = severityRaw === '0' || severityRaw === '1' || severityRaw === '2' ? (Number(severityRaw) as 0 | 1 | 2) : undefined
  // Audit v2.1: từ khoá cần khoảng ngày ≤ 90 và ≥ 3 ký tự — chưa đạt thì bỏ từ khoá (báo dưới toolbar) thay vì để BE 1002.
  const q = value('q')
  const searchIssue = auditSearchIssue(q, rangeOk ? fromDate : undefined, rangeOk ? toDate : undefined)
  const filter: AuditLogBeFilter = {
    branchIds: branchIds?.length ? branchIds : undefined,
    q: searchIssue ? undefined : q,
    event: events?.length ? events : undefined,
    severity,
    actorId: value('actorId'),
    entityType: value('entityType'),
    action: value('action'),
    fromDate: rangeOk ? fromDate : undefined,
    toDate: rangeOk ? toDate : undefined,
  }
  const { data, isLoading, isFetching, error, hasNextPage, isFetchingNextPage, fetchNextPage } = useAuditLogFeed(filter)
  const qc = useQueryClient()
  // "Làm mới": bỏ các trang đã "Tải thêm", chỉ tải lại trang đầu (refetch() sẽ tải lại MỌI trang đã mở).
  const refresh = () => void qc.resetQueries({ queryKey: auditFeedKey(filter), exact: true })
  const rows = useMemo(() => data?.pages.flatMap((p) => p.items) ?? EMPTY_ROWS, [data])

  // Tra tên chi nhánh 1 lần ở bảng (thay vì 1 observer mỗi dòng).
  const { data: branches } = useBranches()
  const branchNames = useMemo(() => new Map((branches ?? []).map((b) => [b.id, b.name])), [branches])

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: rows,
    columns,
    getRowId: (r) => r.id,
    manualFiltering: true,
    state: { columnFilters },
    onColumnFiltersChange,
    getCoreRowModel: getCoreRowModel(),
  })

  const emptyText =
    columnFilters.length > 0 ? 'Không có bản ghi nào khớp điều kiện lọc' : 'Chưa có thao tác nào được ghi nhận'
  const tableRows = table.getRowModel().rows

  // Lỗi vẫn giữ toolbar để còn "Bỏ lọc". 1506 (chi nhánh ngoài phạm vi) khác với thiếu quyền xem nhật ký.
  let errorNode: React.ReactNode = null
  if (error) {
    if (getApiError(error)?.code === OUT_OF_SCOPE_CODE) {
      errorNode = (
        <Alert variant='destructive'>
          <AlertTitle>Chi nhánh ngoài phạm vi của bạn</AlertTitle>
          <AlertDescription>Hãy bỏ lọc chi nhánh hoặc chọn chi nhánh bạn được phép xem.</AlertDescription>
        </Alert>
      )
    } else if (isForbiddenError(error)) {
      errorNode = <ForbiddenNotice what='nhật ký thao tác' />
    } else {
      errorNode = (
        <Alert variant='destructive'>
          <AlertTitle>Không tải được nhật ký</AlertTitle>
          <AlertDescription>{getApiError(error)?.message ?? 'Đã có lỗi xảy ra, vui lòng thử lại.'}</AlertDescription>
        </Alert>
      )
    }
  }

  return (
    <BranchNamesContext.Provider value={branchNames}>
    <div className='flex flex-1 flex-col gap-4'>
      <AuditLogsBeToolbar table={table} onRefresh={refresh} refreshing={isFetching && !isFetchingNextPage} />
      {!rangeOk && (
        <p className='text-destructive text-sm'>Ngày bắt đầu sau ngày kết thúc - bộ lọc ngày đang được bỏ qua.</p>
      )}
      {searchIssue && <p className='text-destructive text-sm'>{searchIssue} - từ khoá đang được bỏ qua.</p>}
      {errorNode ?? (
        <div data-tour='audit-logs-table' className='overflow-hidden rounded-md border'>
          <Table className='min-w-xl'>
            <TableHeader>
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id}>
                  {hg.headers.map((h) => (
                    <TableHead key={h.id} colSpan={h.colSpan}>
                      {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <AuditLogsBeBody
              isLoading={isLoading}
              rows={tableRows}
              emptyText={emptyText}
              onSelect={setSelected}
            />
          </Table>
        </div>
      )}
      {!error && !isLoading && rows.length > 0 && (
        <div data-tour='audit-logs-load-more' className='flex items-center justify-center gap-3 text-sm'>
          <span className='text-muted-foreground'>Đã hiện {rows.length} dòng</span>
          {hasNextPage ? (
            <Button variant='outline' size='sm' disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
              {isFetchingNextPage ? 'Đang tải…' : 'Tải thêm'}
            </Button>
          ) : (
            <span className='text-muted-foreground'>Đã hết nhật ký</span>
          )}
        </div>
      )}
      <AuditLogDetailSheet log={selected} onClose={() => setSelected(null)} />
    </div>
    </BranchNamesContext.Provider>
  )
}

/** Thân bảng memo: mở/đóng sheet (đổi `selected`) không dựng lại hàng trăm dòng vì props ổn định. */
const AuditLogsBeBody = memo(function AuditLogsBeBody({
  isLoading,
  rows,
  emptyText,
  onSelect,
}: {
  isLoading: boolean
  rows: Row<AuditLog>[]
  emptyText: string
  onSelect: (log: AuditLog) => void
}) {
  return (
    <TableBody>
      {isLoading ? (
        Array.from({ length: 8 }).map((_, i) => (
          <TableRow key={`skeleton-${i}`}>
            <TableCell colSpan={columns.length}>
              <Skeleton className='h-8 w-full' />
            </TableCell>
          </TableRow>
        ))
      ) : rows.length ? (
        rows.map((row) => (
          <TableRow
            key={row.id}
            className='cursor-pointer'
            tabIndex={0}
            onClick={() => onSelect(row.original)}
            onKeyDown={(e) => e.key === 'Enter' && onSelect(row.original)}
          >
            {row.getVisibleCells().map((cell) => (
              <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
            ))}
          </TableRow>
        ))
      ) : (
        <TableRow>
          <TableCell colSpan={columns.length} className='h-24 text-center'>
            {emptyText}
          </TableCell>
        </TableRow>
      )}
    </TableBody>
  )
})
