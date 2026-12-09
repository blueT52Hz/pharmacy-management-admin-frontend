import { useCallback, useEffect, useMemo, useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table'
import { toast } from 'sonner'
import type { GroupedPriceRow } from '@/api/contract'
import { useGroupedPriceRows, useSetGeneralPrice } from '@/api/hooks/use-price-books'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { getApiError } from '@/lib/get-api-error'
import { cn } from '@/lib/utils'
import { TableLoadError } from '@/components/table-load-error'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DataTablePagination } from '@/components/data-table'
import { usePersistedColumnVisibility } from '@/features/drugs/components/use-persisted-column-visibility'
import { flattenGroups } from '../group-price-rows'
import { buildPriceColumns, GroupControlsContext } from './price-book-columns'
import { PriceColumnFilterRow } from './price-column-filter-row'
import { PriceBookToolbar } from './price-book-toolbar'
import { priceRowsParams, usePriceBookSearch } from './use-price-book-search'

const route = getRouteApi('/_authenticated/price-book/')
const EMPTY: GroupedPriceRow[] = []
const NO_HIDDEN = {}

function toggled(ids: Set<string>, id: string) {
  const next = new Set(ids)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  return next
}

export function PriceBookTable() {
  const { search, activeCount } = usePriceBookSearch()
  const navigate = route.useNavigate()
  const [columnVisibility, setColumnVisibility] = usePersistedColumnVisibility('price-book-columns', NO_HIDDEN)
  const setGeneral = useSetGeneralPrice()

  // Tìm theo ô chọn hàng (codes) + hàng tìm dưới tiêu đề (code/name) — như KiotViet.
  const { pagination, onPaginationChange, ensurePageInRange } = useTableUrlState({
    search,
    navigate,
    pagination: { defaultPage: 1, defaultPageSize: 15 },
    globalFilter: { enabled: false },
  })
  const params = priceRowsParams(search)
  const searching = Boolean(search.codes?.length || search.code || search.name)
  const { data, isLoading, isPlaceholderData, error, refetch } = useGroupedPriceRows({ ...params, page: pagination.pageIndex + 1, pageSize: pagination.pageSize })
  const groups = data?.items ?? EMPTY
  const [expanded, setExpanded] = useState(new Set<string>())
  const expansionScope = JSON.stringify([params, pagination])
  useEffect(() => {
    setExpanded(new Set())
  }, [expansionScope])
  const toggleExpansion = useCallback((id: string) => setExpanded(ids => toggled(ids, id)), [])
  const rows = useMemo(() => flattenGroups(groups, expanded), [groups, expanded])
  const total = data?.total ?? 0
  const pageCount = Math.ceil(total / pagination.pageSize)
  useEffect(() => {
    if (data && !isPlaceholderData) ensurePageInRange(pageCount)
  }, [data, isPlaceholderData, pageCount, ensurePageInRange])

  const saveGeneral = setGeneral.mutateAsync
  const columns = useMemo(() => {
    const fail = (e: unknown): never => {
      toast.error(getApiError(e)?.message ?? 'Lưu giá thất bại')
      throw e
    }
    return buildPriceColumns((row, price) => saveGeneral({ drugId: row.drugId, unitId: row.unitId, price }).catch(fail))
  }, [saveGeneral])

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: rows,
    columns,
    pageCount,
    getRowId: (r) => `${r.group.drugId}:${r.unit.unitId}:${r.kind}`,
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
      <PriceBookToolbar table={table} params={params} />
      {/* Chỉ vùng này cuộn; header ghim trên cùng. */}
      <div data-tour='price-book-table' className='min-h-0 flex-1 overflow-hidden rounded-md border'>
        <GroupControlsContext.Provider value={{ expanded, toggleExpansion }}>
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
        </GroupControlsContext.Provider>
      </div>
      <DataTablePagination table={table} className='mt-auto' />
    </div>
  )
}
