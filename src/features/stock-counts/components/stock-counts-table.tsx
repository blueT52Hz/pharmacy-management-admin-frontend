import { useEffect } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table'
import type { StockCountSummary } from '@/api/contract'
import { useStockCounts } from '@/api/hooks/use-stock-counts'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { cn } from '@/lib/utils'
import { useBranchStore } from '@/stores/branch-store'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DataTablePagination } from '@/components/data-table'
import { usePersistedColumnVisibility } from '@/features/drugs/components/use-persisted-column-visibility'
import { STOCK_COUNTS_DEFAULT_HIDDEN, stockCountsColumns } from './stock-counts-columns'
import { StockCountsToolbar } from './stock-counts-toolbar'
import { stockCountsParams, useStockCountsSearch } from './use-stock-counts-search'

const route = getRouteApi('/_authenticated/stock-counts/')
const EMPTY: StockCountSummary[] = []

/** Bảng phiếu kiểm kho: phân trang + lọc ở server; bấm dòng mở phiếu. */
export function StockCountsTable() {
  const { search } = useStockCountsSearch()
  const navigate = route.useNavigate()
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const [columnVisibility, setColumnVisibility] = usePersistedColumnVisibility(
    'stock-counts-columns',
    STOCK_COUNTS_DEFAULT_HIDDEN
  )
  const { pagination, onPaginationChange, ensurePageInRange } = useTableUrlState({
    search,
    navigate,
    pagination: { defaultPage: 1, defaultPageSize: 15 },
    globalFilter: { enabled: false },
  })
  const params = stockCountsParams(search, branchId)
  const { data, isLoading } = useStockCounts({ ...params, page: pagination.pageIndex + 1, pageSize: pagination.pageSize })
  const pageCount = Math.ceil((data?.total ?? 0) / pagination.pageSize)
  useEffect(() => {
    ensurePageInRange(pageCount)
  }, [pageCount, ensurePageInRange])

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data?.items ?? EMPTY,
    columns: stockCountsColumns,
    pageCount,
    getRowId: (r) => r.id,
    manualPagination: true,
    manualFiltering: true,
    state: { columnVisibility, pagination },
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange,
    getCoreRowModel: getCoreRowModel(),
  })
  const visibleCount = table.getVisibleLeafColumns().length

  return (
    <div className='flex min-h-0 min-w-0 flex-1 flex-col gap-4'>
      <StockCountsToolbar table={table} params={params} />
      <div className='min-h-0 flex-1 overflow-hidden rounded-md border'>
        <Table className='min-w-3xl' containerClassName='h-full overflow-auto'>
          <TableHeader className='sticky top-0 z-10 [&_th]:bg-[color-mix(in_oklab,var(--color-muted)_50%,var(--color-background))] [&_tr]:border-0 [&_tr>*]:shadow-[inset_0_-1px_0_var(--color-border)]'>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id} className='hover:bg-transparent'>
                {hg.headers.map((h) => (
                  <TableHead
                    key={h.id}
                    className={cn('text-muted-foreground h-10 text-xs font-semibold', h.column.columnDef.meta?.className)}
                  >
                    {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading || !branchId ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={`skeleton-${i}`}>
                  <TableCell colSpan={visibleCount}><Skeleton className='h-8 w-full' /></TableCell>
                </TableRow>
              ))
            ) : table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  className='cursor-pointer'
                  onClick={() => navigate({ to: '/stock-counts/$id', params: { id: row.original.id } })}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className={cn('py-2.5', cell.column.columnDef.meta?.className)}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow className='hover:bg-transparent'>
                <TableCell colSpan={visibleCount} className='h-40 text-center'>
                  <p className='font-medium'>Không tìm thấy kết quả</p>
                  <p className='text-muted-foreground mt-1 text-sm'>
                    Không có phiếu kiểm kho nào phù hợp. Thử đổi thời gian hoặc trạng thái ở bộ lọc.
                  </p>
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
