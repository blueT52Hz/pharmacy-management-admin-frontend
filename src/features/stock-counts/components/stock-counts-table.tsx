import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { flexRender, getCoreRowModel, useReactTable, type RowSelectionState } from '@tanstack/react-table'
import { useCanSeeCost } from '@/hooks/use-can'
import { withoutCostColumns } from '@/lib/cost-columns'
import type { StockCountSort, StockCountSummary } from '@/api/contract'
import { useStockCounts, useToggleStockCountFavourite } from '@/api/hooks/use-stock-counts'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { cn } from '@/lib/utils'
import { useBranchViewScope } from '@/hooks/use-branch-view-scope'
import { TableLoadError } from '@/components/table-load-error'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DataTablePagination } from '@/components/data-table'
import { withChainBranchColumn } from '@/components/chain-view/branch-column'
import { usePersistedColumnVisibility } from '@/features/drugs/components/use-persisted-column-visibility'
import { StockCountRowDetail } from './stock-count-row-detail'
import { STOCK_COUNTS_DEFAULT_HIDDEN, buildStockCountsColumns } from './stock-counts-columns'
import { StockCountsEmptyState } from './stock-counts-empty-state'
import { StockCountsToolbar } from './stock-counts-toolbar'
import type { StockCountsSearch } from '../stock-counts-search'
import { stockCountsParams, useStockCountsSearch } from './use-stock-counts-search'

const route = getRouteApi('/_authenticated/stock-counts/')
const EMPTY: StockCountSummary[] = []

/** Bảng phiếu kiểm kho: phân trang + lọc + sắp xếp ở server; bấm dòng mở chi tiết ngay dưới (KiotViet). */
export function StockCountsTable() {
  const { search, patch } = useStockCountsSearch()
  const navigate = route.useNavigate()
  // Phạm vi qua useBranchViewScope: Toàn chuỗi → branchId null (không gửi), thêm cột Chi nhánh đầu bảng.
  const { branchId, ready } = useBranchViewScope()
  const chain = ready && branchId === null
  // v2: bộ cột mới (Ghi chú hiện mặc định) — bỏ lựa chọn ẩn/hiện đã lưu của bộ cột cũ.
  const [columnVisibility, setColumnVisibility] = usePersistedColumnVisibility(
    'stock-counts-columns-v2',
    STOCK_COUNTS_DEFAULT_HIDDEN
  )
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  // ?expand= (link từ Nhật ký liên thông) chỉ mở sẵn dòng lúc vào trang; sau đó state cục bộ quyết định.
  const [expandedId, setExpandedId] = useState<string | null>(search.expand ?? null)
  const clearExpandParam = () => {
    if (search.expand) navigate({ search: (prev: StockCountsSearch) => ({ ...prev, expand: undefined }), replace: true })
  }
  // Đổi chi nhánh → đóng panel và bỏ ?expand khỏi URL (không mở lại khi quay về/reload).
  // Khoá phạm vi: null = chưa sẵn sàng, 'all' = Toàn chuỗi — bật/tắt Toàn chuỗi cũng đóng panel.
  const scopeKey = ready ? (branchId ?? 'all') : null
  const prevBranch = useRef(scopeKey)
  useEffect(() => {
    if (prevBranch.current && prevBranch.current !== scopeKey) {
      setExpandedId(null)
      clearExpandParam()
    }
    prevBranch.current = scopeKey
  }, [scopeKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const favourite = useToggleStockCountFavourite()

  const { pagination, onPaginationChange, ensurePageInRange } = useTableUrlState({
    search,
    navigate,
    pagination: { defaultPage: 1, defaultPageSize: 15 },
    globalFilter: { enabled: false },
  })
  const params = stockCountsParams(search, branchId)
  const { data, isLoading, error, refetch } = useStockCounts({ ...params, page: pagination.pageIndex + 1, pageSize: pagination.pageSize }, { enabled: ready })
  const pageCount = Math.ceil((data?.total ?? 0) / pagination.pageSize)
  useEffect(() => {
    ensurePageInRange(pageCount)
  }, [pageCount, ensurePageInRange])

  const sort = search.sort ?? '-countDate'
  const toggleFav = favourite.mutate
  // Không có quyền xem giá nhập: BE trả giá trị = null (K8) → bỏ cột giá trị.
  const seeCost = useCanSeeCost()
  const columns = useMemo(
    () =>
      withoutCostColumns(
        buildStockCountsColumns({
        sort,
        // Bấm cột đang sắp → đảo chiều; cột khác → giảm dần trước (mới nhất lên đầu).
        onSort: (key: StockCountSort) => patch({ sort: sort === `-${key}` ? key : `-${key}` }),
        onToggleFavourite: toggleFav,
      }),
        seeCost,
        ['totalDiffValue', 'diffUpValue', 'diffDownValue']
      ),
    [sort, toggleFav, seeCost] // eslint-disable-line react-hooks/exhaustive-deps
  )

  const tableColumns = useMemo(() => withChainBranchColumn(columns, chain), [columns, chain])
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data?.items ?? EMPTY,
    columns: tableColumns,
    pageCount,
    getRowId: (r) => r.id,
    manualPagination: true,
    manualFiltering: true,
    enableRowSelection: true,
    state: { columnVisibility, pagination, rowSelection },
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    onPaginationChange,
    getCoreRowModel: getCoreRowModel(),
  })
  const visibleCount = table.getVisibleLeafColumns().length

  return (
    <div className='flex min-h-0 min-w-0 flex-1 flex-col gap-4'>
      <StockCountsToolbar table={table} params={params} />
      <div data-tour='stock-counts-table' className='min-h-0 flex-1 overflow-hidden rounded-md border'>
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
            {isLoading || !ready ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={`skeleton-${i}`}>
                  <TableCell colSpan={visibleCount}><Skeleton className='h-8 w-full' /></TableCell>
                </TableRow>
              ))
            ) : table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => {
                const open = expandedId === row.original.id
                return (
                  <Fragment key={row.id}>
                    <TableRow
                      data-state={row.getIsSelected() ? 'selected' : undefined}
                      className={cn('cursor-pointer', open && 'bg-primary/5 hover:bg-primary/5')}
                      onClick={() => { setExpandedId(open ? null : row.original.id); clearExpandParam() }}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id} className={cn('py-2.5', cell.column.columnDef.meta?.className)}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                    {open && (
                      <TableRow className='hover:bg-transparent'>
                        <TableCell colSpan={visibleCount} className='p-0 whitespace-normal'>
                          <StockCountRowDetail id={row.original.id} />
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                )
              })
            ) : (
              <TableRow className='hover:bg-transparent'>
                <TableCell colSpan={visibleCount} className='whitespace-normal'>
                  {error ? (
                    <TableLoadError what='danh sách phiếu kiểm kho' error={error} onRetry={() => void refetch()} />
                  ) : (
                    <StockCountsEmptyState />
                  )}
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
