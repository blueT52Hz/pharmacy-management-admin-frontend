import { memo, useMemo, useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { flexRender, getCoreRowModel, useReactTable, type Row } from '@tanstack/react-table'
import { toBeAuditAction, type AuditLog } from '@/api/contract'
import { useAuditLogFeed } from '@/api/hooks/use-audit-logs'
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

/** BE 1506 BRANCH_ACCESS_DENIED: chi nhánh ngoài phạm vi người gọi. */
const OUT_OF_SCOPE_CODE = 1506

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
  const { data, isLoading, error, hasNextPage, isFetchingNextPage, fetchNextPage } = useAuditLogFeed({
    branchIds: branchIds?.length ? branchIds : undefined,
    q: value('q'),
    entityType: value('entityType'),
    action: value('action'),
    fromDate: rangeOk ? fromDate : undefined,
    toDate: rangeOk ? toDate : undefined,
  })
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
      <AuditLogsBeToolbar table={table} />
      {!rangeOk && (
        <p className='text-destructive text-sm'>Ngày bắt đầu sau ngày kết thúc — bộ lọc ngày đang được bỏ qua.</p>
      )}
      {errorNode ?? (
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
