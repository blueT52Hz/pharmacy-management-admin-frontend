import { useEffect, useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import {
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table'
import type { DosageForm, DrugStatus, DrugWithUnits } from '@/api/contract'
import { useDrugs } from '@/api/hooks/use-drugs'
import { cn } from '@/lib/utils'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { DataTablePagination } from '@/components/data-table'
import { drugsColumns as columns } from './drugs-columns'
import { DrugsToolbar } from './drugs-toolbar'

const route = getRouteApi('/_authenticated/drugs/')

const EMPTY_ROWS: DrugWithUnits[] = []

export function DrugsTable() {
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})

  const search = route.useSearch()
  const navigate = route.useNavigate()

  const {
    globalFilter,
    onGlobalFilterChange,
    columnFilters,
    onColumnFiltersChange,
    pagination,
    onPaginationChange,
    ensurePageInRange,
  } = useTableUrlState({
    search,
    navigate,
    pagination: { defaultPage: 1, defaultPageSize: 10 },
    globalFilter: { enabled: true, key: 'filter', trim: true },
    columnFilters: [
      { columnId: 'categoryId', searchKey: 'categoryIds', type: 'array' },
      { columnId: 'dosageForm', searchKey: 'dosageForms', type: 'array' },
      { columnId: 'status', searchKey: 'statuses', type: 'array' },
    ],
  })

  const filterValue = (columnId: string) =>
    (columnFilters.find((f) => f.id === columnId)?.value as string[]) ?? []

  const { data, isLoading } = useDrugs({
    // pageIndex đếm từ 0, API đếm từ 1 — cộng 1 ở đúng một chỗ này.
    page: pagination.pageIndex + 1,
    pageSize: pagination.pageSize,
    q: globalFilter || undefined,
    categoryIds: filterValue('categoryId'),
    dosageForms: filterValue('dosageForm') as DosageForm[],
    statuses: filterValue('status') as DrugStatus[],
  })

  const total = data?.total ?? 0
  const pageCount = Math.ceil(total / pagination.pageSize)

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data?.items ?? EMPTY_ROWS,
    columns,
    pageCount,
    // Lọc và phân trang do handler làm, không làm ở client.
    manualPagination: true,
    manualFiltering: true,
    state: { columnVisibility, columnFilters, globalFilter, pagination },
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    onPaginationChange,
    onGlobalFilterChange,
    onColumnFiltersChange,
  })

  // Xoá filter làm số trang giảm → trang hiện tại có thể vượt quá, đẩy về trang 1.
  useEffect(() => {
    ensurePageInRange(pageCount)
  }, [pageCount, ensurePageInRange])

  const hasFilter = columnFilters.length > 0 || !!globalFilter
  const emptyText = hasFilter
    ? 'Không tìm thấy thuốc nào khớp điều kiện lọc'
    : 'Chưa có thuốc nào trong danh mục'

  return (
    <div
      className={cn(
        'max-sm:has-[div[role="toolbar"]]:mb-16',
        'flex flex-1 flex-col gap-4'
      )}
    >
      <DrugsToolbar table={table} />
      <div className='overflow-hidden rounded-md border'>
        <Table className='min-w-xl'>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    colSpan={header.colSpan}
                    className={cn(
                      header.column.columnDef.meta?.className,
                      header.column.columnDef.meta?.thClassName
                    )}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              // Số dòng skeleton = pageSize để bảng không nhảy chiều cao.
              Array.from({ length: pagination.pageSize }).map((_, i) => (
                <TableRow key={`skeleton-${i}`}>
                  <TableCell colSpan={columns.length}>
                    <Skeleton className='h-8 w-full' />
                  </TableCell>
                </TableRow>
              ))
            ) : table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={cn(
                        cell.column.columnDef.meta?.className,
                        cell.column.columnDef.meta?.tdClassName
                      )}
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className='h-24 text-center'
                >
                  {emptyText}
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
