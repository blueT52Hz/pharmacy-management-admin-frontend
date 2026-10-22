import { Fragment, useEffect, useMemo, useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { flexRender, getCoreRowModel, useReactTable, type RowSelectionState } from '@tanstack/react-table'
import type { SupplierListItem, SupplierSort } from '@/api/contract'
import { isSupplierFieldMissing } from '@/api/contract/be-missing-fields'
import { useSupplierList } from '@/api/hooks/use-suppliers'
import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DataTablePagination } from '@/components/data-table'
import { usePersistedColumnVisibility } from '@/features/drugs/components/use-persisted-column-visibility'
import { SupplierPageTotal, illustrativeDebt, illustrativePurchase } from './supplier-be-display'
import { SupplierRowDetail } from './supplier-row-detail'
import { SUPPLIERS_DEFAULT_HIDDEN, buildSuppliersColumns, money } from './suppliers-columns'
import { SuppliersToolbar } from './suppliers-toolbar'
import { suppliersParams, useSuppliersSearch } from './use-suppliers-search'

const route = getRouteApi('/_authenticated/suppliers/')
const EMPTY: SupplierListItem[] = []

/** Bảng NCC: lọc/sắp/phân trang ở server; dòng tổng đầu bảng; bấm dòng mở chi tiết ngay dưới (KiotViet). */
export function SuppliersTable() {
  const { search, patch } = useSuppliersSearch()
  const navigate = route.useNavigate()
  const [columnVisibility, setColumnVisibility] = usePersistedColumnVisibility('suppliers-columns', SUPPLIERS_DEFAULT_HIDDEN)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})

  const { pagination, onPaginationChange, ensurePageInRange } = useTableUrlState({
    search,
    navigate,
    pagination: { defaultPage: 1, defaultPageSize: 15 },
    globalFilter: { enabled: false },
  })
  const params = suppliersParams(search)
  const { data, isLoading, isError, refetch } = useSupplierList({ ...params, page: pagination.pageIndex + 1, pageSize: pagination.pageSize })
  const pageCount = Math.ceil((data?.total ?? 0) / pagination.pageSize)
  useEffect(() => {
    ensurePageInRange(pageCount)
  }, [pageCount, ensurePageInRange])
  // Đổi trang / lọc / sắp → bỏ chọn: tránh thao tác hàng loạt lên NCC không còn thấy trên màn hình.
  const viewKey = JSON.stringify([params, pagination.pageIndex, pagination.pageSize])
  useEffect(() => {
    setRowSelection({})
  }, [viewKey])

  // Tìm ra đúng 1 NCC → mở sẵn chi tiết (KiotViet).
  const onlyId = (params.q || params.note) && data?.total === 1 ? data.items[0]?.id : undefined
  useEffect(() => {
    if (onlyId) setExpandedId(onlyId)
  }, [onlyId])

  const sort = search.sort ?? '-createdAt'
  const showDebt = useCan('supplier-debt:read')
  const columns = useMemo(
    () =>
      buildSuppliersColumns({
        sort,
        showDebt,
        // Bấm cột đang sắp → đảo chiều; cột khác → tăng dần trước (A→Z).
        onSort: (key: SupplierSort) => patch({ sort: sort === key ? `-${key}` : key }),
      }),
    [sort, showDebt] // eslint-disable-line react-hooks/exhaustive-deps
  )
  // Dòng tổng: số nào hiện ở cột nào.
  // Chế độ BE: BE không có tổng toàn bộ → tổng của trang (R10); thiếu phiếu nhập BE thì cộng số minh hoạ của trang.
  const beMode = isRealDomain('supplier')
  const pageSum = (field: 'totalPurchase' | 'currentDebt') => {
    const items = data?.items ?? EMPTY
    if (!isSupplierFieldMissing(field)) return data?.summary[field]
    return items.reduce((s, i) => s + (field === 'totalPurchase' ? illustrativePurchase(i.id) : illustrativeDebt(i.id)), 0)
  }
  const summaryOf: Record<string, number | undefined> = beMode
    ? { totalPurchase: pageSum('totalPurchase'), currentDebt: pageSum('currentDebt') }
    : { totalPurchase: data?.summary.totalPurchase, currentDebt: data?.summary.currentDebt }

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data?.items ?? EMPTY,
    columns,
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
  const visible = table.getVisibleLeafColumns()

  return (
    <div className='flex min-h-0 min-w-0 flex-1 flex-col gap-4'>
      <SuppliersToolbar table={table} params={params} />
      <div className='min-h-0 flex-1 overflow-hidden rounded-md border'>
        <Table className='min-w-3xl' containerClassName='h-full overflow-auto'>
          <TableHeader className='sticky top-0 z-10 [&_th]:bg-[color-mix(in_oklab,var(--color-muted)_50%,var(--color-background))] [&_tr]:border-0 [&_tr>*]:shadow-[inset_0_-1px_0_var(--color-border)]'>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id} className='hover:bg-transparent'>
                {hg.headers.map((h) => (
                  <TableHead key={h.id} className={cn('text-muted-foreground h-10 text-xs font-semibold', h.column.columnDef.meta?.className)}>
                    {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
            {/* Dòng tổng như KiotViet: tổng trên mọi NCC khớp lọc (chế độ BE: chỉ tổng trang, bọc BeMissing). */}
            <TableRow className='hover:bg-transparent'>
              {visible.map((c) => (
                <TableHead key={c.id} className={cn('h-9 text-sm font-semibold tabular-nums', c.columnDef.meta?.className)}>
                  {c.id in summaryOf
                    ? beMode
                      ? <SupplierPageTotal>{money(summaryOf[c.id] ?? 0)}</SupplierPageTotal>
                      : money(summaryOf[c.id] ?? 0)
                    : null}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={`skeleton-${i}`}>
                  <TableCell colSpan={visible.length}><Skeleton className='h-8 w-full' /></TableCell>
                </TableRow>
              ))
            ) : table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => {
                const open = expandedId === row.original.id
                return (
                  <Fragment key={row.id}>
                    <TableRow
                      className={cn('cursor-pointer', !row.original.isActive && 'text-muted-foreground', open && 'bg-primary/5 hover:bg-primary/5')}
                      onClick={() => setExpandedId(open ? null : row.original.id)}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id} className={cn('py-2.5', cell.column.columnDef.meta?.className)}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                    {open && (
                      <TableRow className='hover:bg-transparent'>
                        <TableCell colSpan={visible.length} className='bg-muted/30 p-0 whitespace-normal'>
                          <SupplierRowDetail supplier={row.original} />
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                )
              })
            ) : (
              <TableRow className='hover:bg-transparent'>
                <TableCell colSpan={visible.length} className='text-muted-foreground py-16 text-center'>
                  {/* Lỗi tải ≠ không có kết quả: nói rõ và cho thử lại. */}
                  {isError ? (
                    <>
                      <p className='text-destructive'>Không tải được danh sách nhà cung cấp</p>
                      <Button variant='link' size='sm' onClick={() => refetch()}>Thử lại</Button>
                    </>
                  ) : (
                    'Không tìm thấy nhà cung cấp nào phù hợp'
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
