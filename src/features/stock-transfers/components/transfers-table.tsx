import { useEffect, useMemo, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import type { StockTransferDetail } from '@/api/contract'
import { toFeTransferDetail } from '@/api/adapters/be-transfer-adapter'
import { beTransferDetail } from '@/api/hooks/transfers-be-api'
import { useStockTransfers } from '@/api/hooks/use-stock-transfers'
import { isRealDomain } from '@/api/real-domains'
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

  // F10: danh sách BE là bản tóm tắt (không có dòng hàng) → chỉ tải chi tiết các phiếu ĐANG HIỆN trên trang.
  const [visibleIds, setVisibleIds] = useState<string[]>([])
  const details = useQueries({
    queries: visibleIds.map((id) => ({
      queryKey: ['stock-transfers', 'detail', id],
      queryFn: async () => toFeTransferDetail(await beTransferDetail(id)),
      enabled: isRealDomain('stock-transfer'),
      staleTime: 30_000,
    })),
  })
  const detailById = new Map(details.flatMap((q) => (q.data ? [[q.data.id, q.data] as const] : [])))
  const rows = useMemo(
    () => (data ?? EMPTY_ROWS).map((t) => (t.lines.length === 0 && detailById.has(t.id) ? detailById.get(t.id)! : t)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, details.map((q) => q.dataUpdatedAt).join(',')]
  )

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: rows,
    columns,
    globalFilterFn,
    initialState: { pagination: { pageIndex: 0, pageSize: 10 } },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const pageIds = table
    .getRowModel()
    .rows.filter((r) => r.original.lines.length === 0 && (r.original.summaryItemCount ?? 0) > 0)
    .map((r) => r.original.id)
    .join(',')
  useEffect(() => {
    if (!isRealDomain('stock-transfer')) return
    setVisibleIds((prev) => {
      const next = [...new Set([...prev, ...(pageIds ? pageIds.split(',') : [])])]
      return next.length === prev.length ? prev : next
    })
  }, [pageIds])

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
