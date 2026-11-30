import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { flexRender, getCoreRowModel, useReactTable, type RowSelectionState } from '@tanstack/react-table'
import { useCanSeeCost } from '@/hooks/use-can'
import { withoutCostColumns } from '@/lib/cost-columns'
import type { InternalUseSort, InternalUseSummary } from '@/api/contract'
import { useInternalUses, useToggleInternalUseFavourite } from '@/api/hooks/use-internal-uses'
import { isRealDomain } from '@/api/real-domains'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { cn } from '@/lib/utils'
import { useBranchViewScope } from '@/hooks/use-branch-view-scope'
import { TableLoadError } from '@/components/table-load-error'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DataTablePagination } from '@/components/data-table'
import { withChainBranchColumn } from '@/components/chain-view/branch-column'
import { DocListEmptyState } from '@/components/stock-doc/doc-list-empty-state'
import { usePersistedColumnVisibility } from '@/features/drugs/components/use-persisted-column-visibility'
import { InternalUseRowDetail } from './internal-use-row-detail'
import { INTERNAL_USES_DEFAULT_HIDDEN, buildInternalUsesColumns } from './internal-uses-columns'
import { InternalUsesToolbar } from './internal-uses-toolbar'
import type { InternalUsesSearch } from '../internal-uses-search'
import { internalUsesParams, useInternalUsesSearch } from './use-internal-uses-search'

const route = getRouteApi('/_authenticated/internal-uses/')
const EMPTY: InternalUseSummary[] = []

/** Bảng phiếu xuất dùng nội bộ: phân trang + lọc + sắp xếp ở server; bấm dòng mở chi tiết ngay dưới (KiotViet). */
export function InternalUsesTable() {
  const { search, patch } = useInternalUsesSearch()
  const navigate = route.useNavigate()
  // Phạm vi qua useBranchViewScope: Toàn chuỗi → branchId null (không gửi), thêm cột Chi nhánh đầu bảng.
  const { branchId, ready } = useBranchViewScope()
  const chain = ready && branchId === null
  const [columnVisibility, setColumnVisibility] = usePersistedColumnVisibility(
    'internal-uses-columns',
    INTERNAL_USES_DEFAULT_HIDDEN
  )
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  // ?expand= (link từ Nhật ký liên thông) chỉ mở sẵn dòng lúc vào trang; sau đó state cục bộ quyết định.
  const [expandedId, setExpandedId] = useState<string | null>(search.expand ?? null)
  const clearExpandParam = () => {
    if (search.expand) navigate({ search: (prev: InternalUsesSearch) => ({ ...prev, expand: undefined }), replace: true })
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
  const favourite = useToggleInternalUseFavourite()

  const { pagination, onPaginationChange, ensurePageInRange } = useTableUrlState({
    search,
    navigate,
    pagination: { defaultPage: 1, defaultPageSize: 15 },
    globalFilter: { enabled: false },
  })
  const params = internalUsesParams(search, branchId)
  // Đổi chi nhánh / bộ lọc / trang → bỏ chọn + đóng chi tiết để "Đã chọn n" và xuất file khớp danh sách đang thấy.
  const paramsKey = JSON.stringify(params)
  // Không đóng panel ở lần chạy đầu (giữ ?expand= mở sẵn): chỉ đóng khi khoá thật sự đổi.
  const viewKey = `${paramsKey}|${pagination.pageIndex}|${pagination.pageSize}`
  const prevViewKey = useRef(viewKey)
  useEffect(() => {
    if (!isRealDomain('internal-use')) return // mock giữ hành vi cũ
    setRowSelection({})
    if (prevViewKey.current !== viewKey) setExpandedId(null)
    prevViewKey.current = viewKey
  }, [viewKey])
  const { data, isLoading, error, refetch } = useInternalUses({ ...params, page: pagination.pageIndex + 1, pageSize: pagination.pageSize }, { enabled: ready })
  const pageCount = Math.ceil((data?.total ?? 0) / pagination.pageSize)
  useEffect(() => {
    ensurePageInRange(pageCount)
  }, [pageCount, ensurePageInRange])

  const sort = search.sort ?? '-usedAt'
  const toggleFav = favourite.mutate
  // Không có quyền xem giá nhập: BE trả giá trị = null (K8) → bỏ cột giá trị.
  const seeCost = useCanSeeCost()
  const columns = useMemo(
    () =>
      withoutCostColumns(
        buildInternalUsesColumns({
        sort,
        // Bấm cột đang sắp → đảo chiều; cột khác → giảm dần trước (mới nhất lên đầu).
        onSort: (key: InternalUseSort) => patch({ sort: sort === `-${key}` ? key : `-${key}` }),
        onToggleFavourite: toggleFav,
      }),
        seeCost,
        ['totalValue']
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
      <InternalUsesToolbar table={table} params={params} />
      <div data-tour='internal-uses-table' className='min-h-0 flex-1 overflow-hidden rounded-md border'>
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
                          <InternalUseRowDetail id={row.original.id} />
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
                    <TableLoadError what='danh sách phiếu xuất dùng nội bộ' error={error} onRetry={() => void refetch()} />
                  ) : (
                    <DocListEmptyState value={search} onWiden={(period) => patch({ period })} />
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
