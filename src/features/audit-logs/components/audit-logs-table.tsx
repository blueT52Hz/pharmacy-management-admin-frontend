import { useEffect } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table'
import type { AuditLog } from '@/api/contract'
import { useAuditLogs } from '@/api/hooks/use-audit-logs'
import { getApiError, isForbiddenError } from '@/lib/get-api-error'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { DataTablePagination } from '@/components/data-table'
import { ForbiddenNotice } from '@/components/forbidden-notice'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { auditLogsColumns as columns } from './audit-logs-columns'
import { AuditLogsToolbar } from './audit-logs-toolbar'

const route = getRouteApi('/_authenticated/audit-logs/')

const EMPTY_ROWS: AuditLog[] = []

export function AuditLogsTable() {
  const search = route.useSearch()
  const navigate = route.useNavigate()

  const {
    globalFilter,
    onGlobalFilterChange,
    columnFilters,
    onColumnFiltersChange,
    pagination,
    onPaginationChange,
    ensurePageInRange,
  } = useTableUrlState({
    search,
    navigate,
    pagination: { defaultPage: 1, defaultPageSize: 20 },
    globalFilter: { enabled: true, key: 'filter', trim: true },
    columnFilters: [
      { columnId: 'entityType', searchKey: 'entityType', type: 'string' },
      { columnId: 'action', searchKey: 'action', type: 'string' },
      { columnId: 'branchId', searchKey: 'branchIds', type: 'array' },
    ],
  })

  const stringFilter = (id: string) =>
    (columnFilters.find((f) => f.id === id)?.value as string | undefined) ||
    undefined
  const branchIds =
    (columnFilters.find((f) => f.id === 'branchId')?.value as
      | string[]
      | undefined) ?? []

  const { data, isLoading, error } = useAuditLogs({
    // pageIndex đếm từ 0, API đếm từ 1 — cộng 1 ở đúng một chỗ này.
    page: pagination.pageIndex + 1,
    pageSize: pagination.pageSize,
    q: globalFilter || undefined,
    entityType: stringFilter('entityType'),
    action: stringFilter('action'),
    branchIds,
  })

  const total = data?.total ?? 0
  const pageCount = Math.ceil(total / pagination.pageSize)

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data?.items ?? EMPTY_ROWS,
    columns,
    pageCount,
    // Lọc và phân trang do handler làm, không làm ở client.
    manualPagination: true,
    manualFiltering: true,
    state: { columnFilters, globalFilter, pagination },
    getCoreRowModel: getCoreRowModel(),
    onPaginationChange,
    onGlobalFilterChange,
    onColumnFiltersChange,
  })

  useEffect(() => {
    ensurePageInRange(pageCount)
  }, [pageCount, ensurePageInRange])

  // Vào bằng URL với vai không đủ quyền: báo rõ, không để lỗi đỏ hay trang trắng.
  if (isForbiddenError(error)) return <ForbiddenNotice what='nhật ký thao tác' />
  if (error) {
    return (
      <Alert variant='destructive'>
        <AlertTitle>Không tải được nhật ký</AlertTitle>
        <AlertDescription>
          {getApiError(error)?.message ?? 'Đã có lỗi xảy ra, vui lòng thử lại.'}
        </AlertDescription>
      </Alert>
    )
  }

  const hasFilter = columnFilters.length > 0 || !!globalFilter
  const emptyText = hasFilter
    ? 'Không có bản ghi nào khớp điều kiện lọc'
    : 'Chưa có thao tác nào được ghi nhận'

  return (
    <div className='flex flex-1 flex-col gap-4'>
      <AuditLogsToolbar table={table} />
      <div data-tour='audit-logs-table' className='overflow-hidden rounded-md border'>
        <Table className='min-w-xl'>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id} colSpan={header.colSpan}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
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
            ) : table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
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
      <DataTablePagination table={table} className='mt-auto' />
    </div>
  )
}
