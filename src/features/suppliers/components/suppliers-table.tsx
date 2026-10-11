import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import type { Supplier } from '@/api/contract'
import { useSuppliers } from '@/api/hooks/use-suppliers'
import { createTextGlobalFilter } from '@/lib/client-table-filters'
import { ClientTableToolbar, SimpleDataTable } from '@/components/data-table'
import { suppliersColumns as columns } from './suppliers-columns'

const EMPTY_ROWS: Supplier[] = []

const STATUS_OPTIONS = [
  { label: 'Đang hợp tác', value: 'active' },
  { label: 'Ngừng hợp tác', value: 'inactive' },
]

const globalFilterFn = createTextGlobalFilter<Supplier>((s) => [
  s.code,
  s.name,
  s.taxCode,
  s.phone,
])

export function SuppliersTable() {
  // Không truyền q: API trả cả mảng, tìm ở client cho phản hồi tức thì.
  const { data, isLoading } = useSuppliers()

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data ?? EMPTY_ROWS,
    columns,
    globalFilterFn,
    initialState: { pagination: { pageIndex: 0, pageSize: 10 } },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const hasFilter =
    table.getState().columnFilters.length > 0 || !!table.getState().globalFilter

  return (
    <SimpleDataTable
      table={table}
      columnCount={columns.length}
      isLoading={isLoading}
      emptyText={
        hasFilter
          ? 'Không tìm thấy nhà cung cấp nào khớp điều kiện lọc'
          : 'Chưa có nhà cung cấp nào'
      }
      toolbar={
        <ClientTableToolbar
          table={table}
          placeholder='Tìm theo mã, tên, mã số thuế, điện thoại...'
          statusOptions={STATUS_OPTIONS}
        />
      }
    />
  )
}
