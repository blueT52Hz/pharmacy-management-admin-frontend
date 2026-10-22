import { useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table'
import { toBeAuditAction, type AuditLog } from '@/api/contract'
import { useAuditLogFeed } from '@/api/hooks/use-audit-logs'
import { getApiError, isForbiddenError } from '@/lib/get-api-error'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { ForbiddenNotice } from '@/components/forbidden-notice'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { AuditLogDetailSheet } from './audit-log-detail-sheet'
import { auditLogsColumns as columns } from './audit-logs-columns'
import { AuditLogsBeToolbar } from './audit-logs-be-toolbar'

const route = getRouteApi('/_authenticated/audit-logs/')

const EMPTY_ROWS: AuditLog[] = []

/** URL `action` cũ (deactivate|activate|override) → giá trị Select BE (status_change); lạ → bỏ. */
const normalizeAction = (v: unknown) => {
  const be = typeof v === 'string' ? toBeAuditAction(v) : undefined
  return be?.toLowerCase()
}

// Cấu hình ngoài component để tham chiếu ổn định (useTableUrlState memo theo mảng này).
const URL_COLUMN_FILTERS = [
  { columnId: 'entityType', searchKey: 'entityType', type: 'string' as const },
  { columnId: 'action', searchKey: 'action', type: 'string' as const, deserialize: normalizeAction },
  { columnId: 'branchId', searchKey: 'branchId', type: 'string' as const },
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

  const { data, isLoading, error, hasNextPage, isFetchingNextPage, fetchNextPage } = useAuditLogFeed({
    branchId: value('branchId'),
    entityType: value('entityType'),
    action: value('action'),
    fromDate: rangeOk ? fromDate : undefined,
    toDate: rangeOk ? toDate : undefined,
  })
  const rows = data?.pages.flatMap((p) => p.items) ?? EMPTY_ROWS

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

  if (isForbiddenError(error)) return <ForbiddenNotice what='nhật ký thao tác' />
  if (error) {
    return (
      <Alert variant='destructive'>
        <AlertTitle>Không tải được nhật ký</AlertTitle>
        <AlertDescription>{getApiError(error)?.message ?? 'Đã có lỗi xảy ra, vui lòng thử lại.'}</AlertDescription>
      </Alert>
    )
  }

  const emptyText =
    columnFilters.length > 0 ? 'Không có bản ghi nào khớp điều kiện lọc' : 'Chưa có thao tác nào được ghi nhận'

  return (
    <div className='flex flex-1 flex-col gap-4'>
      <AuditLogsBeToolbar table={table} />
      {!rangeOk && (
        <p className='text-destructive text-sm'>Ngày bắt đầu sau ngày kết thúc — bộ lọc ngày đang được bỏ qua.</p>
      )}
      <div className='overflow-hidden rounded-md border'>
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
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  className='cursor-pointer'
                  tabIndex={0}
                  onClick={() => setSelected(row.original)}
                  onKeyDown={(e) => e.key === 'Enter' && setSelected(row.original)}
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
        </Table>
      </div>
      {!isLoading && rows.length > 0 && (
        <div className='flex items-center justify-center gap-3 text-sm'>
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
  )
}
