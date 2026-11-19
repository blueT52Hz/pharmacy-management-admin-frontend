import { useMemo } from 'react'
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import type { StockTransferDetail } from '@/api/contract'
import { useStockTransfers } from '@/api/hooks/use-stock-transfers'
import { createTextGlobalFilter } from '@/lib/client-table-filters'
import { useBranchStore } from '@/stores/branch-store'
import { ClientTableToolbar, SimpleDataTable } from '@/components/data-table'
import { createTransfersColumns, type TransferDirection } from './transfers-columns'
import { useTransfersContext } from './transfers-provider'

const EMPTY_ROWS: StockTransferDetail[] = []

/**
 * Một bảng cho MỘT hướng. Tách hai bảng (hai query) thay vì lọc client vì
 * server đã ẩn phiếu nháp khỏi hướng "incoming" — bên nhận không thấy nháp.
 */
export function TransfersTable({ direction }: { direction: TransferDirection }) {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const { branchName } = useTransfersContext()
  const { data, isLoading, error, refetch } = useStockTransfers({ branchId, direction })

  const columns = useMemo(
    () => createTransfersColumns(direction, branchName),
    [direction, branchName]
  )
  const globalFilterFn = useMemo(
    () =>
      createTextGlobalFilter<StockTransferDetail>((t) => [
        t.code,
        branchName(t.fromBranchId),
        branchName(t.toBranchId),
      ]),
    [branchName]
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
      error={error}
      onRetry={() => void refetch()}
      errorWhat='danh sách phiếu điều chuyển'
      table={table}
      columnCount={columns.length}
      isLoading={isLoading || !branchId}
      emptyText={
        hasFilter
          ? 'Không tìm thấy phiếu nào khớp điều kiện lọc'
          : direction === 'outgoing'
            ? 'Chưa có phiếu chuyển đi nào'
            : 'Chưa có phiếu chuyển đến nào'
      }
      toolbar={
        <ClientTableToolbar
          table={table}
          placeholder='Tìm theo mã phiếu, chi nhánh...'
        />
      }
    />
  )
}
