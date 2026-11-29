import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { flexRender, getCoreRowModel, useReactTable, type RowSelectionState } from '@tanstack/react-table'
import type { PurchaseReturnSummary } from '@/api/contract'
import { usePurchaseReturns, useTogglePurchaseReturnFavourite } from '@/api/hooks/use-purchase-returns'
import { useCan, useCanSeeCost } from '@/hooks/use-can'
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
import type { PurchaseReturnsSearch } from '../purchase-returns-search'
import { PurchaseReturnRowDetail } from './purchase-return-row-detail'
import { PURCHASE_RETURNS_DEFAULT_HIDDEN, SUMMARY_KEYS, buildPurchaseReturnsColumns, money } from './purchase-returns-columns'
import { PurchaseReturnsToolbar } from './purchase-returns-toolbar'
import { purchaseReturnsParams, usePurchaseReturnsSearch } from './use-purchase-returns-search'

const route = getRouteApi('/_authenticated/purchase-returns/')
const EMPTY: PurchaseReturnSummary[] = []
const isSummaryKey = (id: string): id is (typeof SUMMARY_KEYS)[number] => (SUMMARY_KEYS as readonly string[]).includes(id)

/** Bảng phiếu trả hàng nhập: phân trang + lọc + sắp xếp ở server; dòng tổng dưới header; bấm dòng mở chi tiết. */
export function PurchaseReturnsTable() {
  const { search, patch } = usePurchaseReturnsSearch()
  const navigate = route.useNavigate()
  // Phạm vi qua useBranchViewScope: Toàn chuỗi → branchId null (không gửi), thêm cột Chi nhánh đầu bảng.
  const { branchId, ready } = useBranchViewScope()
  const chain = ready && branchId === null
  const showPaid = useCan('supplier-debt:read')
  const [columnVisibility, setColumnVisibility] = usePersistedColumnVisibility('purchase-returns-columns', PURCHASE_RETURNS_DEFAULT_HIDDEN)
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  // ?expand= (sau Hoàn thành / link ngoài) chỉ mở sẵn dòng lúc vào trang; sau đó state cục bộ quyết định.
  const [expandedId, setExpandedId] = useState<string | null>(search.expand ?? null)
  const clearExpandParam = () => {
    if (search.expand) navigate({ search: (prev: PurchaseReturnsSearch) => ({ ...prev, expand: undefined }), replace: true })
  }
  // Đổi chi nhánh → đóng panel và bỏ ?expand khỏi URL.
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

  const { pagination, onPaginationChange, ensurePageInRange } = useTableUrlState({
    search, navigate, pagination: { defaultPage: 1, defaultPageSize: 15 }, globalFilter: { enabled: false },
  })
  const params = purchaseReturnsParams(search, branchId)
  // Đổi chi nhánh / bộ lọc / trang → bỏ chọn để "Đã chọn n" và xuất file khớp danh sách đang thấy.
  const paramsKey = JSON.stringify(params)
  useEffect(() => setRowSelection({}), [paramsKey, pagination.pageIndex, pagination.pageSize])
  const { data, isLoading, error, refetch } = usePurchaseReturns({ ...params, page: pagination.pageIndex + 1, pageSize: pagination.pageSize }, { enabled: ready })
  const pageCount = Math.ceil((data?.total ?? 0) / pagination.pageSize)
  useEffect(() => {
    ensurePageInRange(pageCount)
  }, [pageCount, ensurePageInRange])

  const sort = search.sort ?? '-returnedAt'
  const toggleFav = useTogglePurchaseReturnFavourite().mutate
  const seeCost = useCanSeeCost()
  const columns = useMemo(
    () => buildPurchaseReturnsColumns({
      sort, showPaid, seeCost, onToggleFavourite: toggleFav,
      onSort: (key) => patch({ sort: sort === `-${key}` ? key : `-${key}` }),
    }),
    [sort, showPaid, seeCost] // eslint-disable-line react-hooks/exhaustive-deps
  )
  const tableColumns = useMemo(() => withChainBranchColumn(columns, chain), [columns, chain])
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data?.items ?? EMPTY, columns: tableColumns, pageCount, getRowId: (r) => r.id,
    manualPagination: true, manualFiltering: true, enableRowSelection: true,
    state: { columnVisibility, pagination, rowSelection },
    onColumnVisibilityChange: setColumnVisibility, onRowSelectionChange: setRowSelection, onPaginationChange,
    getCoreRowModel: getCoreRowModel(),
  })
  const visible = table.getVisibleLeafColumns()
  const head = 'text-muted-foreground h-10 text-xs font-semibold'

  return (
    <div className='flex min-h-0 min-w-0 flex-1 flex-col gap-4'>
      <PurchaseReturnsToolbar table={table} params={params} />
      <div data-tour='purchase-returns-table' className='min-h-0 flex-1 overflow-hidden rounded-md border'>
        <Table className='min-w-3xl' containerClassName='h-full overflow-auto'>
          <TableHeader className='sticky top-0 z-10 [&_th]:bg-[color-mix(in_oklab,var(--color-muted)_50%,var(--color-background))] [&_tr]:border-0 [&_tr>*]:shadow-[inset_0_-1px_0_var(--color-border)]'>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id} className='hover:bg-transparent'>
                {hg.headers.map((h) => (
                  <TableHead key={h.id} className={cn(head, h.column.columnDef.meta?.className)}>
                    {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
            {/* Dòng tổng KiotViet: cộng MỌI phiếu khớp lọc (server), không tính phiếu huỷ (BE cũng vậy). */}
            {data && data.total > 0 && (
              <TableRow className='hover:bg-transparent'>
                {visible.map((c) => (
                  <TableHead key={c.id} className={cn('h-9 text-xs font-bold tabular-nums', c.columnDef.meta?.className)}>
                    {isSummaryKey(c.id) ? money(data.summary[c.id]) : null}
                  </TableHead>
                ))}
              </TableRow>
            )}
          </TableHeader>
          <TableBody>
            {isLoading || !ready ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={`skeleton-${i}`}><TableCell colSpan={visible.length}><Skeleton className='h-8 w-full' /></TableCell></TableRow>
              ))
            ) : table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => {
                const open = expandedId === row.original.id
                return (
                  <Fragment key={row.id}>
                    <TableRow data-state={row.getIsSelected() ? 'selected' : undefined}
                      className={cn('cursor-pointer', open && 'bg-primary/5 hover:bg-primary/5')}
                      onClick={() => { setExpandedId(open ? null : row.original.id); clearExpandParam() }}>
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id} className={cn('py-2.5', cell.column.columnDef.meta?.className)}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                    {open && (
                      <TableRow className='hover:bg-transparent'>
                        <TableCell colSpan={visible.length} className='p-0 whitespace-normal'>
                          <PurchaseReturnRowDetail id={row.original.id} />
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                )
              })
            ) : (
              <TableRow className='hover:bg-transparent'>
                <TableCell colSpan={visible.length} className='whitespace-normal'>
                  {error ? (
                    <TableLoadError what='danh sách phiếu trả hàng nhập' error={error} onRetry={() => void refetch()} />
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
