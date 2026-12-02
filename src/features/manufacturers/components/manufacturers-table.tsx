import { useEffect } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { getCoreRowModel, useReactTable } from '@tanstack/react-table'
import type { Manufacturer } from '@/api/contract'
import { useManufacturersPage } from '@/api/hooks/use-manufacturers'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { SimpleDataTable } from '@/components/data-table'
import { manufacturersColumns as columns } from './manufacturers-columns'
import { ManufacturersToolbar } from './manufacturers-toolbar'

const route = getRouteApi('/_authenticated/manufacturers/')
const EMPTY_ROWS: Manufacturer[] = []

/** Bảng nhà sản xuất: phân trang + lọc + tìm ở server (URL là nguồn trạng thái). */
export function ManufacturersTable() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const { pagination, onPaginationChange, ensurePageInRange } = useTableUrlState({
    search,
    navigate,
    pagination: { defaultPage: 1, defaultPageSize: 10 },
    globalFilter: { enabled: false },
  })

  const { data, isLoading, error, refetch } = useManufacturersPage({
    page: pagination.pageIndex + 1,
    limit: pagination.pageSize,
    search: search.q,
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
    getRowId: (m) => m.id,
    manualPagination: true,
    manualFiltering: true,
    state: { pagination },
    onPaginationChange,
    getCoreRowModel: getCoreRowModel(),
  })

  const hasFilter = !!(search.q || search.status)

  return (
    <SimpleDataTable
      scrollBody
      error={error}
      onRetry={() => void refetch()}
      errorWhat='danh sách nhà sản xuất'
      table={table}
      columnCount={columns.length}
      isLoading={isLoading}
      emptyText={
        hasFilter
          ? 'Không tìm thấy nhà sản xuất nào khớp điều kiện lọc'
          : 'Chưa có nhà sản xuất nào'
      }
      toolbar={<ManufacturersToolbar />}
    />
  )
}
