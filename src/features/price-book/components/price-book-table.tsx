import { useEffect, useMemo } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table'
import { toast } from 'sonner'
import type { PriceRow } from '@/api/contract'
import { usePriceBooks, usePriceRows, useSetBookItem, useSetGeneralPrice } from '@/api/hooks/use-price-books'
import { useCan, useCanAccessAllBranches, useCanSeeCost } from '@/hooks/use-can'
import { isRealDomain } from '@/api/real-domains'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { getApiError } from '@/lib/get-api-error'
import { cn } from '@/lib/utils'
import { useBranchStore } from '@/stores/branch-store'
import { TableLoadError } from '@/components/table-load-error'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DataTablePagination } from '@/components/data-table'
import { usePersistedColumnVisibility } from '@/features/drugs/components/use-persisted-column-visibility'
import { buildPriceColumns } from './price-book-columns'
import { PriceColumnFilterRow } from './price-column-filter-row'
import { PriceBookToolbar } from './price-book-toolbar'
import { GENERAL_BOOK_ID, priceRowsParams, selectedBookIds, usePriceBookSearch } from './use-price-book-search'

const route = getRouteApi('/_authenticated/price-book/')
const EMPTY: PriceRow[] = []
const NO_HIDDEN = {}

export function PriceBookTable({ onCreateBook }: { onCreateBook: () => void }) {
  const { search, activeCount } = usePriceBookSearch()
  const navigate = route.useNavigate()
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const canEdit = useCan('price-book:update')
  const chainWide = useCanAccessAllBranches()
  const seeCost = useCanSeeCost()
  const canEditGeneral = !isRealDomain('price-book') || chainWide
  const { data: allBooks = [] } = usePriceBooks()
  const selected = selectedBookIds(search)
  const showGeneral = selected.includes(GENERAL_BOOK_ID)
  // Giữ thứ tự cột theo danh sách bảng (như KiotViet), không theo thứ tự bấm chọn.
  const books = useMemo(() => allBooks.filter((b) => selected.includes(b.id)), [allBooks, selected.join(',')]) // eslint-disable-line react-hooks/exhaustive-deps
  // Cột chỉ dựng lại khi id/tên bảng đổi — itemCount đổi sau mỗi lần thêm/bỏ hàng không được làm
  // remount ô giá (mất focus + số đang gõ khi người dùng Tab sang ô kế tiếp).
  const columnKey = `${showGeneral}|` + books.map((b) => `${b.id}\u0000${b.name}\u0000${b.editable}`).join('\u0001')
  const columnBooks = useMemo(() => books, [columnKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const [columnVisibility, setColumnVisibility] = usePersistedColumnVisibility('price-book-columns', NO_HIDDEN)
  const setGeneral = useSetGeneralPrice()
  const setItem = useSetBookItem()

  // Không dùng ô tìm tổng: tìm theo ô chọn hàng (codes) + hàng tìm dưới tiêu đề (code/name) — như KiotViet.
  const { pagination, onPaginationChange, ensurePageInRange } = useTableUrlState({
    search,
    navigate,
    pagination: { defaultPage: 1, defaultPageSize: 15 },
    globalFilter: { enabled: false },
  })
  const params = priceRowsParams(search, branchId, seeCost)
  const searching = Boolean(search.codes?.length || search.code || search.name)
  const { data, isLoading, error, refetch } = usePriceRows({ ...params, page: pagination.pageIndex + 1, pageSize: pagination.pageSize })
  const total = data?.total ?? 0
  const pageCount = Math.ceil(total / pagination.pageSize)
  useEffect(() => {
    ensurePageInRange(pageCount)
  }, [pageCount, ensurePageInRange])

  // mutateAsync ổn định theo instance mutation → columns chỉ dựng lại khi bảng chọn/quyền đổi.
  const saveGeneral = setGeneral.mutateAsync
  const saveItem = setItem.mutateAsync
  const columns = useMemo(() => {
    const fail = (e: unknown): never => {
      toast.error(getApiError(e)?.message ?? 'Lưu giá thất bại')
      throw e
    }
    return buildPriceColumns(columnBooks, showGeneral, canEdit, canEditGeneral, {
      general: (row, price) => saveGeneral({ drugId: row.drugId, unitId: row.unitId, price }).catch(fail),
      book: (bookId, row, price) => saveItem({ bookId, drugId: row.drugId, unitId: row.unitId, price }).catch(fail),
    }, seeCost)
  }, [columnBooks, showGeneral, canEdit, canEditGeneral, saveGeneral, saveItem, seeCost])

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data?.items ?? EMPTY,
    columns,
    pageCount,
    getRowId: (r) => `${r.drugId}:${r.unitId}`,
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
      <PriceBookToolbar table={table} params={params} books={books} total={total} onCreateBook={onCreateBook} />
      {/* Chỉ vùng này cuộn; header ghim trên cùng. */}
      <div data-tour='price-book-table' className='min-h-0 flex-1 overflow-hidden rounded-md border'>
        <Table className='min-w-xl' containerClassName='h-full overflow-auto'>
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
            <PriceColumnFilterRow columns={table.getVisibleLeafColumns()} />
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: pagination.pageSize }).map((_, i) => (
                <TableRow key={`skeleton-${i}`}>
                  <TableCell colSpan={visibleCount}><Skeleton className='h-8 w-full' /></TableCell>
                </TableRow>
              ))
            ) : table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={cn('py-1.5', cell.column.columnDef.meta?.className, cell.column.columnDef.meta?.tdClassName)}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={visibleCount} className='h-24 text-center whitespace-normal'>
                  {error ? (
                    <TableLoadError what='bảng giá' error={error} onRetry={() => void refetch()} />
                  ) : activeCount > 0 || searching ? 'Không có hàng hóa nào khớp điều kiện lọc' : 'Chưa có hàng hóa nào'}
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
