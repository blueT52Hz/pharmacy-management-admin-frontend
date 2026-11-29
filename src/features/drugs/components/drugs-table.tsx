import { Fragment, useEffect, useMemo, useState } from 'react'
import {
  flexRender, getCoreRowModel, useReactTable, type ExpandedState, type RowSelectionState,
} from '@tanstack/react-table'
import { useCanSeeCost } from '@/hooks/use-can'
import { withoutCostColumns } from '@/lib/cost-columns'
import type { DrugListItem } from '@/api/contract'
import { productListSource, useProductList, withoutBranchParams } from '@/api/hooks/use-product-list'
import { useBranchViewScope } from '@/hooks/use-branch-view-scope'
import { cn } from '@/lib/utils'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { TableLoadError } from '@/components/table-load-error'
import { DqgUnmappedBanner } from '@/components/dqg-unmapped-banner'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { DataTablePagination } from '@/components/data-table'
import { BranchStockBreakdownTable, branchExpandColumn } from './branch-stock-breakdown'
import { DrugDetailPanel } from './drug-detail-panel'
import { DrugsBulkActions } from './drugs-bulk-actions'
import { DrugsPrimaryButtons } from './drugs-primary-buttons'
import {
  BRANCH_DEFAULT_VISIBILITY, CATALOG_DEFAULT_VISIBILITY, branchColumns, catalogColumns,
} from './drugs-columns'
import { DrugsExportAllButton, DrugsSummaryRow } from './drugs-table-summary-and-export'
import { DrugsToolbar } from './drugs-toolbar'
import { ProductsFilterPanel } from './products-filter-panel'
import { usePersistedColumnVisibility } from './use-persisted-column-visibility'
import { useProductsScreen } from './products-screen'
import { productsQueryParams, useProductsRoute, useProductsSearch } from './use-products-search'

const EMPTY_ROWS: DrugListItem[] = []

/**
 * Bảng dùng chung của 2 màn: Danh mục hàng hoá (`catalog`) và Hàng hoá chi nhánh (`branch`) — màn lấy từ
 * `ProductsScreenContext`. Mỗi màn có danh sách cột + key "Hiển thị" riêng; lọc/sắp xếp/phân trang ở server.
 */
export function DrugsTable() {
  const screen = useProductsScreen()
  const branchScreen = screen === 'branch'
  // Bộ lọc panel đọc thẳng từ search; useTableUrlState chỉ lo ô tìm + phân trang.
  const { search, activeCount, advancedCount } = useProductsSearch()
  const { navigate } = useProductsRoute()
  // Phạm vi chi nhánh chỉ qua useBranchViewScope (T6 thêm Toàn chuỗi ở đó). Danh mục không phụ thuộc chi nhánh.
  const scope = useBranchViewScope()
  const branchId = branchScreen ? scope.branchId : null
  const ready = !branchScreen || scope.ready
  const chain = branchScreen && ready && branchId === null
  const [columnVisibility, setColumnVisibility] = usePersistedColumnVisibility(
    branchScreen ? 'branch-products-columns' : 'products-columns',
    branchScreen ? BRANCH_DEFAULT_VISIBILITY : CATALOG_DEFAULT_VISIBILITY
  )
  // Giá vốn tính từ giá nhập lô — người không có quyền xem giá nhập nhận null (K8, đọc thành 0) → bỏ 2 cột.
  const seeCost = useCanSeeCost()
  const columns = useMemo(() => {
    const base = branchScreen ? branchColumns : catalogColumns
    // Toàn chuỗi (cách b): thêm nút ▸ mở dòng con theo chi nhánh ở đầu bảng.
    return withoutCostColumns(chain ? [branchExpandColumn, ...base] : base, seeCost, ['avgCost', 'lastPurchaseCost'])
  }, [branchScreen, chain, seeCost])
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<ExpandedState>({})
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  // Dữ liệu hàng đã chọn, kể cả ở trang khác — để thao tác hàng loạt/xuất file sau khi chuyển trang.
  const [seen, setSeen] = useState<Record<string, DrugListItem>>({})
  // Đổi chi nhánh / bật-tắt Toàn chuỗi → bỏ chọn, quên dòng đã thấy và đóng ▸/chi tiết: không giữ số liệu phạm vi cũ.
  const scopeKey = `${branchId ?? 'all'}:${ready}`
  const [prevScopeKey, setPrevScopeKey] = useState(scopeKey)
  if (prevScopeKey !== scopeKey) {
    setPrevScopeKey(scopeKey)
    setRowSelection({})
    setSeen({})
    setExpanded({})
    setExpandedId(null)
  }

  const { globalFilter, onGlobalFilterChange, pagination, onPaginationChange, ensurePageInRange } = useTableUrlState({
    search,
    navigate,
    pagination: { defaultPage: 1, defaultPageSize: 15 },
    globalFilter: { enabled: true, key: 'filter', trim: true },
  })

  const allParams = productsQueryParams(search, globalFilter ?? '', branchId)
  const queryParams = branchScreen ? allParams : withoutBranchParams(allParams)
  const { data, isLoading, error, refetch } = useProductList(screen, {
    // pageIndex đếm từ 0, API đếm từ 1 — cộng 1 ở đúng một chỗ này.
    page: pagination.pageIndex + 1,
    pageSize: pagination.pageSize,
    ...queryParams,
  }, branchId, ready)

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
    state: { columnVisibility, globalFilter, pagination, rowSelection, expanded },
    onColumnVisibilityChange: setColumnVisibility,
    onExpandedChange: setExpanded,
    // Dòng con ▸ chỉ có ở Toàn chuỗi (BE trả `branches` cho mọi dòng trong trang).
    getRowCanExpand: (r) => Boolean(r.original.branchStock?.branches?.length),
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
  const emptyText = !ready
    ? 'Chọn chi nhánh để xem hàng hoá chi nhánh'
    : activeCount > 0 || advancedCount > 0 || globalFilter
      ? 'Không tìm thấy hàng hóa nào khớp điều kiện lọc'
      : branchScreen ? 'Chi nhánh chưa có hàng hoá nào (chưa từng nhập lô)' : 'Chưa có hàng hóa nào'

  return (
    <div className='flex min-h-0 flex-1 gap-4'>
      <ProductsFilterPanel />
      <div className={cn('max-sm:has-[div[role="toolbar"]]:mb-16', 'flex min-h-0 min-w-0 flex-1 flex-col gap-4')}>
        <DrugsToolbar
          table={table}
          actions={
            <>
              {/* Tạo hàng là việc của Danh mục; hàng mới chưa có lô nên chưa hiện ở màn chi nhánh. */}
              {!branchScreen && <DrugsPrimaryButtons />}
              {selected.length > 0
                ? <DrugsBulkActions selected={selected} onClear={clearSelection} />
                : <DrugsExportAllButton screen={screen} params={queryParams} branchId={branchId} disabled={!ready} />}
            </>
          }
        />
        {!branchScreen && <DqgUnmappedBanner />}
        {/* Chỉ vùng này cuộn; header + dòng tổng ghim trên cùng. */}
        <div data-tour='products-table' className='min-h-0 flex-1 overflow-hidden rounded-md border max-md:min-h-[65svh] max-md:flex-none'>
          <Table className='min-w-xl' containerClassName='h-full overflow-auto'>
            {/* Nền thead không che được tbody khi sticky → tô nền đặc từng ô (dòng tổng = muted/50 pha nền).
                border-collapse không vẽ border khi sticky (để lộ khe 1px) → bỏ border, kẻ viền bằng inset shadow. */}
            <TableHeader className='sticky top-0 z-10 [&_tr]:border-0 [&_th]:bg-background [&_td]:bg-[color-mix(in_oklab,var(--color-muted)_50%,var(--color-background))] [&_tr>*]:shadow-[inset_0_-1px_0_var(--color-border)]'>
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
              {!isLoading && data?.summary && total > 0 && (
                <DrugsSummaryRow columns={table.getVisibleLeafColumns()} summary={data.summary} real={productListSource(screen) === 'be'} />
              )}
            </TableHeader>
            <TableBody>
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
                  const detailOpen = expandedId === row.original.id
                  return (
                    <Fragment key={row.id}>
                      <TableRow
                        className='cursor-pointer'
                        data-state={detailOpen || row.getIsSelected() ? 'selected' : undefined}
                        onClick={() => setExpandedId(detailOpen ? null : row.original.id)}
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
                      {row.getIsExpanded() && row.original.branchStock?.branches && (
                        <TableRow className='hover:bg-transparent'>
                          <TableCell colSpan={row.getVisibleCells().length} className='bg-muted/20 p-0'>
                            <BranchStockBreakdownTable branches={row.original.branchStock.branches} seeCost={seeCost} />
                          </TableCell>
                        </TableRow>
                      )}
                      {detailOpen && (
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
                  <TableCell colSpan={visibleCount} className='h-24 text-center whitespace-normal'>
                    {error ? (
                      <TableLoadError what='danh sách hàng hoá' error={error} onRetry={() => void refetch()} />
                    ) : (
                      emptyText
                    )}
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
