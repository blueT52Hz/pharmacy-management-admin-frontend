import { useMemo, useState } from 'react'
import {
  getCoreRowModel,
  useReactTable,
  type ColumnFiltersState,
  type PaginationState,
} from '@tanstack/react-table'
import type { SalesOrderDetail, SalesOrderStatus } from '@/api/contract'
import { useBeSalesOrdersPage } from '@/api/hooks/use-sales-orders'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { useBranchViewScope } from '@/hooks/use-branch-view-scope'
import { SimpleDataTable } from '@/components/data-table'
import { withChainBranchColumn } from '@/components/chain-view/branch-column'
import { createSalesOrdersColumns } from './sales-orders-columns'
import { SalesOrdersToolbar } from './sales-orders-toolbar'

const EMPTY_ROWS: SalesOrderDetail[] = []
const customerLabel = (_id?: string) => ''

/**
 * Bảng hoá đơn bán chế độ BE: phân trang + tìm (mã/SĐT) + lọc 1 trạng thái ở server (R9, R10).
 * Đổi chi nhánh / từ khoá / trạng thái → về trang 1.
 */
export function SalesOrdersBeTable() {
  // Toàn chuỗi → branchId null (không gửi), thêm cột Chi nhánh đầu bảng.
  const { branchId, ready } = useBranchViewScope()
  const chain = ready && branchId === null
  const [input, setInput] = useState('')
  const search = useDebouncedValue(input.trim(), 300)
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 })

  // BE chỉ lọc 1 trạng thái: chọn nhiều → bỏ lọc.
  const picked = (columnFilters.find((f) => f.id === 'status')?.value as string[] | undefined) ?? []
  const status = picked.length === 1 ? (picked[0] as SalesOrderStatus) : undefined

  // Đổi phạm vi (chi nhánh/từ khoá/trạng thái) → về trang 1 (điều chỉnh state khi render).
  const [prevScope, setPrevScope] = useState({ branchId, search, status })
  if (prevScope.branchId !== branchId || prevScope.search !== search || prevScope.status !== status) {
    setPrevScope({ branchId, search, status })
    setPagination((p) => ({ ...p, pageIndex: 0 }))
  }

  const { data, isLoading, isPlaceholderData, error, refetch } = useBeSalesOrdersPage({
    branchId,
    status,
    search: search || undefined,
    page: pagination.pageIndex + 1,
    pageSize: pagination.pageSize,
  }, { enabled: ready })
  // placeholder giữ trang cũ khi đổi trang/lọc, nhưng KHÔNG được hiện đơn của chi nhánh khác.
  // Toàn chuỗi: không phân biệt được placeholder đến từ chi nhánh hay toàn chuỗi → luôn coi là cũ (hiện khung chờ).
  const stale = isPlaceholderData && !!data?.items[0] && (chain || data.items[0].branchId !== branchId)
  const rows = stale ? EMPTY_ROWS : (data?.items ?? EMPTY_ROWS)

  const columns = useMemo(() => withChainBranchColumn(createSalesOrdersColumns(customerLabel), chain), [chain])
  const pageCount = Math.max(1, Math.ceil((data?.total ?? 0) / pagination.pageSize))

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: rows,
    columns,
    pageCount,
    getRowId: (r) => r.id,
    manualPagination: true,
    manualFiltering: true,
    state: { pagination, columnFilters },
    onPaginationChange: setPagination,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
  })

  const hasFilter = !!status || !!search

  return (
    <SimpleDataTable
      error={error}
      onRetry={() => void refetch()}
      errorWhat='danh sách hoá đơn'
      table={table}
      columnCount={columns.length}
      isLoading={isLoading || !ready || stale}
      emptyText={
        hasFilter
          ? 'Không tìm thấy hoá đơn nào khớp điều kiện lọc'
          : 'Chưa có hoá đơn nào'
      }
      toolbar={
        <SalesOrdersToolbar table={table} be={{ search: input, onSearchChange: setInput }} />
      }
    />
  )
}
