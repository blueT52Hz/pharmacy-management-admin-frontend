import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { flexRender, getCoreRowModel, useReactTable, type RowSelectionState } from '@tanstack/react-table'
import type { GoodsReceiptSort, GoodsReceiptSummary } from '@/api/contract'
import { useGoodsReceipts } from '@/api/hooks/use-goods-receipts'
import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { cn } from '@/lib/utils'
import { useBranchStore } from '@/stores/branch-store'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DataTablePagination } from '@/components/data-table'
import { DocListEmptyState } from '@/components/stock-doc/doc-list-empty-state'
import { usePersistedColumnVisibility } from '@/features/drugs/components/use-persisted-column-visibility'
import type { GoodsReceiptsSearch } from '../goods-receipts-search'
import { GoodsReceiptRowDetail } from './goods-receipt-row-detail'
import { GOODS_RECEIPTS_DEFAULT_HIDDEN, SUMMARY_KEYS, buildGoodsReceiptsColumns, money } from './goods-receipts-columns'
import { GoodsReceiptsToolbar } from './goods-receipts-toolbar'
import { goodsReceiptsParams, useGoodsReceiptsSearch } from './use-goods-receipts-search'

const route = getRouteApi('/_authenticated/goods-receipts/')
const EMPTY: GoodsReceiptSummary[] = []
const isSummaryKey = (id: string): id is (typeof SUMMARY_KEYS)[number] => (SUMMARY_KEYS as readonly string[]).includes(id)

/** Bảng phiếu nhập: phân trang + lọc + sắp xếp ở server; dòng tổng dưới header; bấm dòng mở chi tiết (KiotViet). */
export function GoodsReceiptsTable() {
  const { search, patch } = useGoodsReceiptsSearch()
  const navigate = route.useNavigate()
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const showPaid = useCan('supplier-debt:read')
  const real = isRealDomain('goods-receipt')
  const [columnVisibility, setColumnVisibility] = usePersistedColumnVisibility('goods-receipts-columns', GOODS_RECEIPTS_DEFAULT_HIDDEN)
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  // ?expand= (sau Hoàn thành) chỉ mở sẵn dòng lúc vào trang; sau đó state cục bộ quyết định.
  const [expandedId, setExpandedId] = useState<string | null>(search.expand ?? null)
  const clearExpandParam = () => {
    if (search.expand) navigate({ search: (prev: GoodsReceiptsSearch) => ({ ...prev, expand: undefined }), replace: true })
  }
  // Đổi chi nhánh → đóng panel và bỏ ?expand khỏi URL (không mở lại khi quay về/reload).
  const prevBranch = useRef(branchId)
  useEffect(() => {
    if (prevBranch.current && prevBranch.current !== branchId) {
      setExpandedId(null)
      clearExpandParam()
    }
    prevBranch.current = branchId
  }, [branchId]) // eslint-disable-line react-hooks/exhaustive-deps

  const { pagination, onPaginationChange, ensurePageInRange } = useTableUrlState({
    search, navigate, pagination: { defaultPage: 1, defaultPageSize: 15 }, globalFilter: { enabled: false },
  })
  const params = goodsReceiptsParams(search, branchId)
  // Đổi chi nhánh / bộ lọc / trang → bỏ chọn để "Đã chọn n" và xuất file khớp danh sách đang thấy.
  const paramsKey = JSON.stringify(params)
  useEffect(() => setRowSelection({}), [paramsKey, pagination.pageIndex, pagination.pageSize])
  const { data, isLoading } = useGoodsReceipts({ ...params, page: pagination.pageIndex + 1, pageSize: pagination.pageSize })
  const pageCount = Math.ceil((data?.total ?? 0) / pagination.pageSize)
  useEffect(() => {
    ensurePageInRange(pageCount)
  }, [pageCount, ensurePageInRange])

  const sort = search.sort ?? '-receiptDate'
  const columns = useMemo(
    () => buildGoodsReceiptsColumns({
      sort, showPaid,
      onSort: (key: GoodsReceiptSort) => patch({ sort: sort === `-${key}` ? key : `-${key}` }),
    }),
    [sort, showPaid] // eslint-disable-line react-hooks/exhaustive-deps
  )

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data?.items ?? EMPTY, columns, pageCount, getRowId: (r) => r.id,
    manualPagination: true, manualFiltering: true, enableRowSelection: true,
    state: { columnVisibility, pagination, rowSelection },
    onColumnVisibilityChange: setColumnVisibility, onRowSelectionChange: setRowSelection, onPaginationChange,
    getCoreRowModel: getCoreRowModel(),
  })
  const visible = table.getVisibleLeafColumns()
  const head = 'text-muted-foreground h-10 text-xs font-semibold'

  return (
    <div className='flex min-h-0 min-w-0 flex-1 flex-col gap-4'>
      <GoodsReceiptsToolbar table={table} params={params} />
      <div className='min-h-0 flex-1 overflow-hidden rounded-md border'>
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
            {/* Dòng tổng KiotViet: cộng MỌI phiếu khớp lọc (server), không tính phiếu hủy. */}
            {data && data.total > 0 && (
              <TableRow className='hover:bg-transparent'>
                {visible.map((c) => (
                  <TableHead key={c.id} className={cn('h-9 text-xs font-bold tabular-nums', c.columnDef.meta?.className)}>
                    {isSummaryKey(c.id) ? (
                      real
                        // R10: BE chỉ có tổng trang hiện tại, không có tổng mọi phiếu khớp lọc.
                        ? <span className='text-destructive line-through' title='Tổng của trang hiện tại — BE chưa có tổng toàn bộ các phiếu khớp lọc'>{money(data.summary[c.id])}</span>
                        : money(data.summary[c.id])
                    ) : null}
                  </TableHead>
                ))}
              </TableRow>
            )}
          </TableHeader>
          <TableBody>
            {isLoading || !branchId ? (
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
                          <GoodsReceiptRowDetail id={row.original.id} />
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                )
              })
            ) : (
              <TableRow className='hover:bg-transparent'>
                <TableCell colSpan={visible.length} className='whitespace-normal'>
                  <DocListEmptyState value={search} onWiden={(period) => patch({ period })} />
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
