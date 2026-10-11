import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import type { Customer } from '@/api/contract'
import { useCustomers } from '@/api/hooks/use-customers'
import { createTextGlobalFilter } from '@/lib/client-table-filters'
import { ClientTableToolbar, SimpleDataTable } from '@/components/data-table'
import { customersColumns as columns } from './customers-columns'

const EMPTY_ROWS: Customer[] = []

const STATUS_OPTIONS = [
  { label: 'Đang theo dõi', value: 'active' },
  { label: 'Ngừng theo dõi', value: 'inactive' },
]

const globalFilterFn = createTextGlobalFilter<Customer>((c) => [
  c.name,
  c.phone,
  c.address,
])

export function CustomersTable() {
  // Không truyền q: API trả cả mảng, tìm ở client cho phản hồi tức thì.
  const { data, isLoading } = useCustomers()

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
          ? 'Không tìm thấy khách hàng nào khớp điều kiện lọc'
          : 'Chưa có khách hàng nào'
      }
      toolbar={
        <ClientTableToolbar
          table={table}
          placeholder='Tìm theo tên, điện thoại, địa chỉ...'
          statusOptions={STATUS_OPTIONS}
        />
      }
    />
  )
}
