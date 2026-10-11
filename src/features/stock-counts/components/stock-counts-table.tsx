import { useMemo } from 'react'
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { STOCK_COUNT_SCOPE_LABELS, type StockCountDetail } from '@/api/contract'
import { useStockCounts } from '@/api/hooks/use-stock-counts'
import { createTextGlobalFilter } from '@/lib/client-table-filters'
import { useBranchStore } from '@/stores/branch-store'
import { ClientTableToolbar, SimpleDataTable } from '@/components/data-table'
import { createStockCountsColumns } from './stock-counts-columns'

const EMPTY_ROWS: StockCountDetail[] = []

export function StockCountsTable() {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const { data, isLoading } = useStockCounts({ branchId })

  const columns = useMemo(() => createStockCountsColumns(), [])
  const globalFilterFn = useMemo(
    () =>
      createTextGlobalFilter<StockCountDetail>((c) => [
        c.code,
        STOCK_COUNT_SCOPE_LABELS[c.scope],
      ]),
    []
  )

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

  const hasFilter = !!table.getState().globalFilter

  return (
    <SimpleDataTable
      table={table}
      columnCount={columns.length}
      isLoading={isLoading || !branchId}
      emptyText={
        hasFilter
          ? 'Không tìm thấy phiếu nào khớp điều kiện lọc'
          : 'Chưa có phiếu kiểm kê nào'
      }
      toolbar={
        <ClientTableToolbar table={table} placeholder='Tìm theo mã phiếu, phạm vi...' />
      }
    />
  )
}
