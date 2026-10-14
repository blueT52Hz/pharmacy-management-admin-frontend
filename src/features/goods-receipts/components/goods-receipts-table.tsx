import { useMemo } from 'react'
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import type { GoodsReceiptWithLines } from '@/api/contract'
import { useGoodsReceipts } from '@/api/hooks/use-goods-receipts'
import { useSuppliers } from '@/api/hooks/use-suppliers'
import { useCan } from '@/hooks/use-can'
import { createTextGlobalFilter } from '@/lib/client-table-filters'
import { useBranchStore } from '@/stores/branch-store'
import { SimpleDataTable } from '@/components/data-table'
import { createGoodsReceiptsColumns } from './goods-receipts-columns'
import { GoodsReceiptsToolbar } from './goods-receipts-toolbar'

const EMPTY_ROWS: GoodsReceiptWithLines[] = []

export function GoodsReceiptsTable() {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  // queryKey chứa branchId → đổi chi nhánh là thấy phiếu của chi nhánh mới.
  const { data, isLoading } = useGoodsReceipts({ branchId })
  const { data: suppliers } = useSuppliers()

  const supplierName = useMemo(() => {
    const byId = new Map((suppliers ?? []).map((s) => [s.id, s.name]))
    return (id: string) => byId.get(id) ?? ''
  }, [suppliers])

  const showDebt = useCan('supplier_debt:view')
  const columns = useMemo(
    () => createGoodsReceiptsColumns(supplierName, showDebt),
    [supplierName, showDebt]
  )
  const globalFilterFn = useMemo(
    () =>
      createTextGlobalFilter<GoodsReceiptWithLines>((r) => [
        r.code,
        r.invoiceNo,
        supplierName(r.supplierId),
      ]),
    [supplierName]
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

  const hasFilter =
    table.getState().columnFilters.length > 0 || !!table.getState().globalFilter

  return (
    <SimpleDataTable
      table={table}
      columnCount={columns.length}
      isLoading={isLoading || !branchId}
      emptyText={
        hasFilter
          ? 'Không tìm thấy phiếu nhập nào khớp điều kiện lọc'
          : 'Chưa có phiếu nhập nào'
      }
      toolbar={<GoodsReceiptsToolbar table={table} />}
    />
  )
}
