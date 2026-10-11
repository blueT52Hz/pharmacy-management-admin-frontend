import {
  getCoreRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import type { User } from '@/api/contract'
import { useRoles } from '@/api/hooks/use-roles'
import { useUsers } from '@/api/hooks/use-users'
import { createTextGlobalFilter } from '@/lib/client-table-filters'
import { ClientTableToolbar, SimpleDataTable } from '@/components/data-table'
import { DataTableFacetedFilter } from '@/components/data-table/faceted-filter'
import { usersColumns as columns } from './users-columns'

const EMPTY_ROWS: User[] = []

const STATUS_OPTIONS = [
  { label: 'Hoạt động', value: 'active' },
  { label: 'Đã khoá', value: 'inactive' },
]

const globalFilterFn = createTextGlobalFilter<User>((u) => [
  u.fullName,
  u.username,
  u.email,
])

export function UsersTable() {
  const { data, isLoading } = useUsers()
  const { data: roles = [] } = useRoles()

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
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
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
          ? 'Không tìm thấy người dùng nào khớp điều kiện lọc'
          : 'Chưa có người dùng nào'
      }
      toolbar={
        <ClientTableToolbar
          table={table}
          placeholder='Tìm theo tên, tài khoản, email...'
          statusOptions={STATUS_OPTIONS}
          filters={
            <DataTableFacetedFilter
              column={table.getColumn('roleIds')}
              title='Vai trò'
              options={roles.map((r) => ({ label: r.name, value: r.id }))}
            />
          }
        />
      }
    />
  )
}
