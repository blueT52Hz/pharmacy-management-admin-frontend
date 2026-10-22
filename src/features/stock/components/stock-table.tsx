import { useMemo, useState } from 'react'
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import type { BatchStatus, StockBatchRow } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { useDrugs } from '@/api/hooks/use-drugs'
import { useStockScreenRows } from '@/api/hooks/use-stock-batches'
import { useUnits } from '@/api/hooks/use-units'
import { formatLotNumber } from '@/lib/default-lot'
import { expiryStatus } from '@/lib/expiry'
import { createTextGlobalFilter } from '@/lib/client-table-filters'
import { formatQuantity } from '@/lib/unit-conversion'
import { useBranchStore } from '@/stores/branch-store'
import { SimpleDataTable } from '@/components/data-table'
import { StockBatchDetailDialog } from './stock-batch-detail-dialog'
import { StockBatchRecallDialog } from './stock-batch-recall-dialog'
import { StockBatchStatusDialog } from './stock-batch-status-dialog'
import { createStockBeColumns } from './stock-be-columns'
import { createStockColumns } from './stock-columns'
import { StockStats } from './stock-stats'
import { StockToolbar } from './stock-toolbar'

const EMPTY_ROWS: StockBatchRow[] = []

const globalFilterFn = createTextGlobalFilter<StockBatchRow>((r) => [
  r.drugName,
  r.drugCode,
  r.lot.lotNumber,
  formatLotNumber(r.lot.lotNumber),
])

/** Dialog đang mở (mỗi lúc một cái). Giữ dòng làm snapshot; đóng dialog khi xong thao tác. */
type DialogState =
  | { kind: 'detail'; row: StockBatchRow }
  | { kind: 'status'; row: StockBatchRow; target: BatchStatus }
  | { kind: 'recall'; row: StockBatchRow }
  | null

export function StockTable() {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  // Chế độ BE: thêm cột/lọc/thao tác lô; mock toàn phần giữ nguyên màn cũ.
  const beMode = isRealDomain('stock')
  const [includeEmpty, setIncludeEmpty] = useState(false)
  const [dialog, setDialog] = useState<DialogState>(null)
  // queryKey chứa branchId → đổi chi nhánh là lấy dữ liệu mới.
  const { data, isLoading } = useStockScreenRows({ branchId, inStockOnly: !includeEmpty })
  // 24 thuốc: lấy một trang lớn để có bộ quy đổi đơn vị cho cột Tồn.
  const { data: drugPage } = useDrugs({ page: 1, pageSize: 200 })
  const { data: units } = useUnits()

  const columns = useMemo(() => {
    const drugById = new Map((drugPage?.items ?? []).map((d) => [d.id, d]))
    const formatQty = (row: StockBatchRow) => {
      const drug = drugById.get(row.drugId)
      // Chưa tải xong thuốc/đơn vị thì hiện số thô theo đơn vị gốc.
      if (!drug || !units) {
        return `${row.qtyOnHand.toLocaleString('vi-VN')} ${row.baseUnitName.toLowerCase()}`
      }
      return formatQuantity(row.qtyOnHand, drug.conversions, units, drug.baseUnitId)
    }
    return beMode
      ? createStockBeColumns(formatQty, {
          onDetail: (row) => setDialog({ kind: 'detail', row }),
          onStatus: (row, target) => setDialog({ kind: 'status', row, target }),
          onRecall: (row) => setDialog({ kind: 'recall', row }),
        })
      : createStockColumns(formatQty)
  }, [drugPage, units, beMode])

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
  const close = (open: boolean) => !open && setDialog(null)

  return (
    <div className='flex flex-1 flex-col gap-4'>
      <StockStats rows={data ?? EMPTY_ROWS} beMode={beMode} />
      <SimpleDataTable
        table={table}
        columnCount={columns.length}
        isLoading={isLoading || !branchId}
        emptyText={
          hasFilter
            ? 'Không có lô nào khớp điều kiện lọc'
            : 'Chi nhánh này chưa có tồn kho'
        }
        toolbar={
          <StockToolbar
            table={table}
            beMode={beMode}
            includeEmpty={includeEmpty}
            onIncludeEmptyChange={setIncludeEmpty}
          />
        }
        rowClassName={(r) =>
          // Lô đã hết hàng (chỉ có khi bật công tắc) hiện mờ; lô hết hạn tô nền đỏ nhạt.
          r.qtyOnHand === 0
            ? 'opacity-60'
            : expiryStatus(r.lot.expDate) === 'expired'
              ? 'bg-destructive/5 hover:bg-destructive/10'
              : undefined
        }
      />

      {dialog?.kind === 'detail' && (
        <StockBatchDetailDialog
          row={dialog.row}
          onOpenChange={close}
          onStatus={(row, target) => setDialog({ kind: 'status', row, target })}
          onRecall={(row) => setDialog({ kind: 'recall', row })}
        />
      )}
      {dialog?.kind === 'status' && (
        <StockBatchStatusDialog row={dialog.row} initialTarget={dialog.target} onOpenChange={close} />
      )}
      {dialog?.kind === 'recall' && <StockBatchRecallDialog row={dialog.row} onOpenChange={close} />}
    </div>
  )
}
