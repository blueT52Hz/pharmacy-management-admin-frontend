import { useEffect } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { getCoreRowModel, useReactTable } from '@tanstack/react-table'
import type { User } from '@/api/contract'
import { useUsersPage } from '@/api/hooks/use-users'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { SimpleDataTable } from '@/components/data-table'
import { usersColumns as columns } from './users-columns'
import { UsersToolbar } from './users-toolbar'

const route = getRouteApi('/_authenticated/users/')
const EMPTY_ROWS: User[] = []

/** Bảng người dùng: phân trang + lọc + tìm ở server (URL là nguồn trạng thái). */
export function UsersTable() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const { pagination, onPaginationChange, ensurePageInRange } = useTableUrlState({
    search,
    navigate,
    pagination: { defaultPage: 1, defaultPageSize: 10 },
    globalFilter: { enabled: false },
  })

  const { data, isLoading } = useUsersPage({
    page: pagination.pageIndex + 1,
    limit: pagination.pageSize,
    search: search.q,
    roleCode: search.roleCode,
    status: search.status,
  })
  const pageCount = data?.totalPages ?? 0
  useEffect(() => {
    ensurePageInRange(pageCount)
  }, [pageCount, ensurePageInRange])

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data?.hits ?? EMPTY_ROWS,
    columns,
    pageCount,
    getRowId: (u) => u.id,
    manualPagination: true,
    manualFiltering: true,
    state: { pagination },
    onPaginationChange,
    getCoreRowModel: getCoreRowModel(),
  })

  const hasFilter = !!(search.q || search.roleCode || search.status)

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
      toolbar={<UsersToolbar />}
    />
  )
}
