import {
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import type { Role } from '@/api/contract'
import { useRoles } from '@/api/hooks/use-roles'
import { SimpleDataTable } from '@/components/data-table'
import { rolesColumns as columns } from './roles-columns'

const EMPTY_ROWS: Role[] = []

/** Không có ô tìm kiếm: số vai trò ít, nhìn là thấy. */
export function RolesTable() {
  const { data, isLoading } = useRoles()

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data ?? EMPTY_ROWS,
    columns,
    initialState: { pagination: { pageIndex: 0, pageSize: 10 } },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  return (
    <SimpleDataTable
      table={table}
      columnCount={columns.length}
      isLoading={isLoading}
      emptyText='Chưa có vai trò nào'
      toolbar={null}
    />
  )
}
