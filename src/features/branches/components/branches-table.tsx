import { useEffect } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { getCoreRowModel, useReactTable } from '@tanstack/react-table'
import type { Branch } from '@/api/contract'
import { useBranchesPage } from '@/api/hooks/use-branches'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { SimpleDataTable } from '@/components/data-table'
import { branchesColumns as columns } from './branches-columns'
import { BranchesToolbar } from './branches-toolbar'

const route = getRouteApi('/_authenticated/branches/')
const EMPTY_ROWS: Branch[] = []

/** Bảng chi nhánh: phân trang + lọc + tìm ở server (URL là nguồn trạng thái). */
export function BranchesTable() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const { pagination, onPaginationChange, ensurePageInRange } = useTableUrlState({
    search,
    navigate,
    pagination: { defaultPage: 1, defaultPageSize: 10 },
    globalFilter: { enabled: false },
  })

  const { data, isLoading, error, refetch } = useBranchesPage({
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
    getRowId: (b) => b.id,
    manualPagination: true,
    manualFiltering: true,
    state: { pagination },
    onPaginationChange,
    getCoreRowModel: getCoreRowModel(),
  })

  const hasFilter = !!(search.q || search.status)

  return (
    <SimpleDataTable
      error={error}
      onRetry={() => void refetch()}
      errorWhat='danh sách chi nhánh'
      table={table}
      columnCount={columns.length}
      isLoading={isLoading}
      emptyText={
        hasFilter ? 'Không tìm thấy chi nhánh nào khớp điều kiện lọc' : 'Chưa có chi nhánh nào'
      }
      toolbar={<BranchesToolbar />}
    />
  )
}
