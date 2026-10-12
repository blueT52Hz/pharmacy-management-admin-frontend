import { useMemo } from 'react'
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import type { StockRow } from '@/api/contract'
import { useDrugs } from '@/api/hooks/use-drugs'
import { useStock } from '@/api/hooks/use-stock'
import { useUnits } from '@/api/hooks/use-units'
import { formatLotNumber } from '@/lib/default-lot'
import { expiryStatus } from '@/lib/expiry'
import { createTextGlobalFilter } from '@/lib/client-table-filters'
import { formatQuantity } from '@/lib/unit-conversion'
import { useBranchStore } from '@/stores/branch-store'
import { SimpleDataTable } from '@/components/data-table'
import { createStockColumns } from './stock-columns'
import { StockStats } from './stock-stats'
import { StockToolbar } from './stock-toolbar'

const EMPTY_ROWS: StockRow[] = []

const globalFilterFn = createTextGlobalFilter<StockRow>((r) => [
  r.drugName,
  r.drugCode,
  r.lot.lotNumber,
  formatLotNumber(r.lot.lotNumber),
])

export function StockTable() {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  // queryKey của useStock chứa branchId → đổi chi nhánh là lấy dữ liệu mới.
  const { data, isLoading } = useStock({ branchId })
  // 24 thuốc: lấy một trang lớn để có bộ quy đổi đơn vị cho cột Tồn.
  const { data: drugPage } = useDrugs({ page: 1, pageSize: 200 })
  const { data: units } = useUnits()

  const columns = useMemo(() => {
    const drugById = new Map((drugPage?.items ?? []).map((d) => [d.id, d]))
    return createStockColumns((row) => {
      const drug = drugById.get(row.drugId)
      // Chưa tải xong thuốc/đơn vị thì hiện số thô theo đơn vị gốc.
      if (!drug || !units) {
        return `${row.qtyOnHand.toLocaleString('vi-VN')} ${row.baseUnitName.toLowerCase()}`
      }
      return formatQuantity(row.qtyOnHand, drug.conversions, units, drug.baseUnitId)
    })
  }, [drugPage, units])

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data ?? EMPTY_ROWS,
    columns,
    globalFilterFn,
    initialState: {
      // Server đã sắp HSD tăng dần; giữ nguyên làm sắp xếp mặc định ở client.
      sorting: [{ id: 'expDate', desc: false }],
      columnVisibility: { expiryStatus: false },
      pagination: { pageIndex: 0, pageSize: 10 },
    },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const hasFilter =
    table.getState().columnFilters.length > 0 || !!table.getState().globalFilter

  return (
    <div className='flex flex-1 flex-col gap-4'>
      <StockStats rows={data ?? EMPTY_ROWS} />
      <SimpleDataTable
        table={table}
        columnCount={columns.length}
        isLoading={isLoading || !branchId}
        emptyText={
          hasFilter
            ? 'Không có lô nào khớp điều kiện lọc'
            : 'Chi nhánh này chưa có tồn kho'
        }
        toolbar={<StockToolbar table={table} />}
        rowClassName={(r) =>
          expiryStatus(r.lot.expDate) === 'expired'
            ? 'bg-destructive/5 hover:bg-destructive/10'
            : undefined
        }
      />
    </div>
  )
}
