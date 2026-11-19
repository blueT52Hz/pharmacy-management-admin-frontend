import { useEffect } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { getCoreRowModel, useReactTable } from '@tanstack/react-table'
import type { Unit } from '@/api/contract'
import { useUnitsPage } from '@/api/hooks/use-units'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { SimpleDataTable } from '@/components/data-table'
import { unitsColumns as columns } from './units-columns'
import { UnitsToolbar } from './units-toolbar'

const route = getRouteApi('/_authenticated/units/')
const EMPTY_ROWS: Unit[] = []

/** Bảng đơn vị tính: phân trang + tìm ở server (URL là nguồn trạng thái). */
export function UnitsTable() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const { pagination, onPaginationChange, ensurePageInRange } = useTableUrlState({
    search,
    navigate,
    pagination: { defaultPage: 1, defaultPageSize: 10 },
    globalFilter: { enabled: false },
  })

  const { data, isLoading, error, refetch } = useUnitsPage({
    page: pagination.pageIndex + 1,
    limit: pagination.pageSize,
    search: search.q,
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

  return (
    <SimpleDataTable
      error={error}
      onRetry={() => void refetch()}
      errorWhat='danh sách đơn vị tính'
      table={table}
      columnCount={columns.length}
      isLoading={isLoading}
      emptyText={search.q ? 'Không tìm thấy đơn vị nào khớp từ khoá' : 'Chưa có đơn vị tính nào'}
      toolbar={<UnitsToolbar />}
    />
  )
}
