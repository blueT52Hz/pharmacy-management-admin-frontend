import { Fragment, useEffect, useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { flexRender, getCoreRowModel, useReactTable, type RowSelectionState } from '@tanstack/react-table'
import type { DrugListItem } from '@/api/contract'
import { useDrugs } from '@/api/hooks/use-drugs'
import { cn } from '@/lib/utils'
import { useBranchStore } from '@/stores/branch-store'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { DataTablePagination } from '@/components/data-table'
import { DrugDetailPanel } from './drug-detail-panel'
import { DrugsBulkActions } from './drugs-bulk-actions'
import { DEFAULT_HIDDEN_COLUMNS, drugsColumns as columns } from './drugs-columns'
import { DrugsExportAllButton, DrugsSummaryRow } from './drugs-table-summary-and-export'
import { DrugsToolbar } from './drugs-toolbar'
import { ProductsFilterPanel } from './products-filter-panel'
import { usePersistedColumnVisibility } from './use-persisted-column-visibility'
import { productsQueryParams, useProductsSearch } from './use-products-search'

const route = getRouteApi('/_authenticated/products/')

const EMPTY_ROWS: DrugListItem[] = []

export function DrugsTable() {
  // Bộ lọc panel đọc thẳng từ search; useTableUrlState chỉ lo ô tìm + phân trang.
  const { search, activeCount, advancedCount } = useProductsSearch()
  const navigate = route.useNavigate()
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const [columnVisibility, setColumnVisibility] = usePersistedColumnVisibility('products-columns', DEFAULT_HIDDEN_COLUMNS)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  // Dữ liệu hàng đã chọn, kể cả ở trang khác — để thao tác hàng loạt/xuất file sau khi chuyển trang.
  const [seen, setSeen] = useState<Record<string, DrugListItem>>({})

  const { globalFilter, onGlobalFilterChange, pagination, onPaginationChange, ensurePageInRange } = useTableUrlState({
    search,
    navigate,
    pagination: { defaultPage: 1, defaultPageSize: 15 },
    globalFilter: { enabled: true, key: 'filter', trim: true },
  })

  const queryParams = productsQueryParams(search, globalFilter ?? '', branchId)
  const { data, isLoading } = useDrugs({
    // pageIndex đếm từ 0, API đếm từ 1 — cộng 1 ở đúng một chỗ này.
    page: pagination.pageIndex + 1,
    pageSize: pagination.pageSize,
    ...queryParams,
  })

  const total = data?.total ?? 0
  const pageCount = Math.ceil(total / pagination.pageSize)

  useEffect(() => {
    const items = data?.items
    if (items?.length) setSeen((prev) => ({ ...prev, ...Object.fromEntries(items.map((d) => [d.id, d])) }))
  }, [data])

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data?.items ?? EMPTY_ROWS,
    columns,
    pageCount,
    getRowId: (r) => r.id,
    // Lọc và phân trang do handler làm, không làm ở client.
    manualPagination: true,
    manualFiltering: true,
    state: { columnVisibility, globalFilter, pagination, rowSelection },
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    onPaginationChange,
    onGlobalFilterChange,
  })
  const selected = Object.keys(rowSelection).filter((id) => rowSelection[id] && seen[id]).map((id) => seen[id])
  const clearSelection = () => setRowSelection({})

  // Đổi lọc làm số trang giảm → trang hiện tại có thể vượt quá, đẩy về trang 1.
  useEffect(() => {
    ensurePageInRange(pageCount)
  }, [pageCount, ensurePageInRange])

  const visibleCount = table.getVisibleLeafColumns().length
  const emptyText = activeCount > 0 || advancedCount > 0 || globalFilter
    ? 'Không tìm thấy hàng hóa nào khớp điều kiện lọc'
    : 'Chưa có hàng hóa nào'

  return (
    <div className='flex flex-1 gap-4'>
      <ProductsFilterPanel />
      <div className={cn('max-sm:has-[div[role="toolbar"]]:mb-16', 'flex min-w-0 flex-1 flex-col gap-4')}>
        <DrugsToolbar
          table={table}
          actions={
            selected.length > 0
              ? <DrugsBulkActions selected={selected} onClear={clearSelection} />
              : <DrugsExportAllButton params={queryParams} />
          }
        />
        <div className='overflow-x-auto rounded-md border'>
          <Table className='min-w-xl'>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      colSpan={header.colSpan}
                      className={cn(header.column.columnDef.meta?.className, header.column.columnDef.meta?.thClassName)}
                    >
                      {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {!isLoading && data?.summary && total > 0 && (
                <DrugsSummaryRow columns={table.getVisibleLeafColumns()} summary={data.summary} />
              )}
              {isLoading ? (
                // Số dòng skeleton = pageSize để bảng không nhảy chiều cao.
                Array.from({ length: pagination.pageSize }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`}>
                    <TableCell colSpan={visibleCount}>
                      <Skeleton className='h-8 w-full' />
                    </TableCell>
                  </TableRow>
                ))
              ) : table.getRowModel().rows.length ? (
                table.getRowModel().rows.map((row) => {
                  const expanded = expandedId === row.original.id
                  return (
                    <Fragment key={row.id}>
                      <TableRow
                        className='cursor-pointer'
                        data-state={expanded || row.getIsSelected() ? 'selected' : undefined}
                        onClick={() => setExpandedId(expanded ? null : row.original.id)}
                      >
                        {row.getVisibleCells().map((cell) => (
                          <TableCell
                            key={cell.id}
                            className={cn(cell.column.columnDef.meta?.className, cell.column.columnDef.meta?.tdClassName)}
                          >
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </TableCell>
                        ))}
                      </TableRow>
                      {expanded && (
                        <TableRow className='hover:bg-transparent'>
                          <TableCell colSpan={row.getVisibleCells().length} className='bg-muted/30 p-0'>
                            <DrugDetailPanel drug={row.original} onClose={() => setExpandedId(null)} />
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  )
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={visibleCount} className='h-24 text-center'>
                    {emptyText}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <DataTablePagination table={table} className='mt-auto' />
      </div>
    </div>
  )
}
