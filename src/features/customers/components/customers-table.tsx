import { Fragment, useEffect, useMemo, useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { flexRender, getCoreRowModel, useReactTable, type RowSelectionState } from '@tanstack/react-table'
import type { CustomerListItem, CustomerSort } from '@/api/contract'
import { useCustomerList } from '@/api/hooks/use-customers'
import { useCan } from '@/hooks/use-can'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { money } from '@/lib/format-money'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DataTablePagination } from '@/components/data-table'
import { usePersistedColumnVisibility } from '@/features/drugs/components/use-persisted-column-visibility'
import { CustomerRowDetail } from './customer-row-detail'
import { CUSTOMERS_DEFAULT_HIDDEN, buildCustomersColumns } from './customers-columns'
import { CustomersToolbar } from './customers-toolbar'
import { customersParams, useCustomersSearch } from './use-customers-search'

const route = getRouteApi('/_authenticated/customers/')
const EMPTY: CustomerListItem[] = []

/** Bảng KH: lọc/sắp/phân trang ở server; dòng tổng đầu bảng; bấm dòng mở chi tiết ngay dưới (KiotViet). */
export function CustomersTable() {
  const { search, patch, byBranch, workingBranchId } = useCustomersSearch()
  const navigate = route.useNavigate()
  const [columnVisibility, setColumnVisibility] = usePersistedColumnVisibility('customers-columns', CUSTOMERS_DEFAULT_HIDDEN)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})

  const { pagination, onPaginationChange, ensurePageInRange } = useTableUrlState({
    search,
    navigate,
    pagination: { defaultPage: 1, defaultPageSize: 15 },
    globalFilter: { enabled: false },
  })
  const params = customersParams(search, { byBranch, workingBranchId })
  const { data, isLoading, isError, refetch } = useCustomerList({ ...params, page: pagination.pageIndex + 1, pageSize: pagination.pageSize })
  const pageCount = Math.ceil((data?.total ?? 0) / pagination.pageSize)
  useEffect(() => {
    ensurePageInRange(pageCount)
  }, [pageCount, ensurePageInRange])
  // Đổi trang / lọc / sắp → bỏ chọn: tránh thao tác hàng loạt lên KH không còn thấy trên màn hình.
  const viewKey = JSON.stringify([params, pagination.pageIndex, pagination.pageSize])
  useEffect(() => {
    setRowSelection({})
  }, [viewKey])

  // Tìm ra đúng 1 KH → mở sẵn chi tiết (KiotViet).
  const onlyId = params.q && data?.total === 1 ? data.items[0]?.id : undefined
  useEffect(() => {
    if (onlyId) setExpandedId(onlyId)
  }, [onlyId])

  const sort = search.sort ?? '-createdAt'
  const showDebt = useCan('customer-debt:read')
  const columns = useMemo(
    () =>
      buildCustomersColumns({
        sort,
        showDebt,
        showBranch: byBranch,
        // Bấm cột đang sắp → đảo chiều; cột khác → tăng dần trước (A→Z).
        onSort: (key: CustomerSort) => patch({ sort: sort === key ? `-${key}` : key }),
      }),
    [sort, showDebt, byBranch] // eslint-disable-line react-hooks/exhaustive-deps
  )
  // Dòng tổng: số nào hiện ở cột nào.
  const summaryOf: Record<string, number | undefined> = {
    currentDebt: data?.summary.currentDebt,
    totalSales: data?.summary.totalSales,
    totalSalesNet: data?.summary.totalSalesNet,
  }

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
      <CustomersToolbar table={table} params={params} />
      <div data-tour='customers-table' className='min-h-0 flex-1 overflow-hidden rounded-md border'>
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
            {/* Dòng tổng như KiotViet: tổng trên mọi KH khớp lọc, không chỉ trang này. */}
            <TableRow className='hover:bg-transparent'>
              {visible.map((c) => (
                <TableHead key={c.id} className={cn('h-9 text-sm font-semibold tabular-nums', c.columnDef.meta?.className)}>
                  {c.id in summaryOf ? money(summaryOf[c.id] ?? 0) : null}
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
                          <CustomerRowDetail customer={row.original} />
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
                      <p className='text-destructive'>Không tải được danh sách khách hàng</p>
                      <Button variant='link' size='sm' onClick={() => refetch()}>Thử lại</Button>
                    </>
                  ) : (
                    'Không tìm thấy khách hàng nào phù hợp'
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
