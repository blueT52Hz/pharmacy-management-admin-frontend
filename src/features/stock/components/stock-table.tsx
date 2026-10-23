import { Fragment, useMemo, useState } from 'react'
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnFiltersState,
} from '@tanstack/react-table'
import type { BatchStatus, StockBatchRow } from '@/api/contract'
import { useDrugs } from '@/api/hooks/use-drugs'
import { useStockScreenRows } from '@/api/hooks/use-stock-batches'
import { useUnits } from '@/api/hooks/use-units'
import { formatLotNumber } from '@/lib/default-lot'
import { expiryStatus } from '@/lib/expiry'
import { createTextGlobalFilter } from '@/lib/client-table-filters'
import { formatQuantity } from '@/lib/unit-conversion'
import { cn } from '@/lib/utils'
import { useBranchStore } from '@/stores/branch-store'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DataTablePagination } from '@/components/data-table'
import { STICKY_TABLE_HEADER_CLASS, STICKY_TABLE_HEAD_CELL_CLASS } from '@/components/data-table/sticky-table-header-class'
import { DataTableViewOptions } from '@/components/data-table/view-options'
import { usePersistedColumnVisibility } from '@/features/drugs/components/use-persisted-column-visibility'
import { StockBatchRecallDialog } from './stock-batch-recall-dialog'
import { StockBatchRowDetail } from './stock-batch-row-detail'
import { StockBatchStatusDialog } from './stock-batch-status-dialog'
import { createStockBeColumns } from './stock-be-columns'
import { createStockColumns } from './stock-columns'
import { useStockFilters } from './stock-filters-context'
import { StockStats } from './stock-stats'
import { StockToolbar } from './stock-toolbar'

const EMPTY_ROWS: StockBatchRow[] = []

const globalFilterFn = createTextGlobalFilter<StockBatchRow>((r) => [
  r.drugName,
  r.drugCode,
  r.lot.lotNumber,
  formatLotNumber(r.lot.lotNumber),
])

/** Dialog thao tác lô đang mở (mỗi lúc một cái); đóng khi xong thao tác. */
type DialogState =
  | { kind: 'status'; row: StockBatchRow; target: BatchStatus }
  | { kind: 'recall'; row: StockBatchRow }
  | null

/** Tab Theo lô: lọc/sắp/phân trang ở client; chế độ BE bấm dòng mở chi tiết lô ngay bên dưới. */
export function StockTable() {
  const { filters, beMode, activeCount } = useStockFilters()
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const [dialog, setDialog] = useState<DialogState>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [columnVisibility, setColumnVisibility] = usePersistedColumnVisibility('stock-columns', {
    expiryStatus: false,
    // Cột Tồn đã ghi đơn vị gốc ở dòng phụ → ẩn mặc định cho bảng vừa khung (bật lại ở Hiển thị).
    baseUnitName: false,
  })
  // queryKey chứa branchId → đổi chi nhánh là lấy dữ liệu mới.
  const { data, isLoading } = useStockScreenRows({ branchId, inStockOnly: !filters.includeEmpty })
  // Lấy một trang lớn để có bộ quy đổi đơn vị cho cột Tồn.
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
          onDetail: (row) => setExpandedId((id) => (id === row.lot.id ? null : row.lot.id)),
          onStatus: (row, target) => setDialog({ kind: 'status', row, target }),
          onRecall: (row) => setDialog({ kind: 'recall', row }),
        })
      : createStockColumns(formatQty)
  }, [drugPage, units, beMode])

  // Bộ lọc nằm ở cột lọc trái + ô tìm (context) → đưa vào bảng dạng state điều khiển.
  const columnFilters = useMemo<ColumnFiltersState>(
    () => [
      ...(filters.expiry.length ? [{ id: 'expiryStatus', value: filters.expiry }] : []),
      ...(beMode && filters.batchStatus.length ? [{ id: 'batchStatus', value: filters.batchStatus }] : []),
    ],
    [filters.expiry, filters.batchStatus, beMode]
  )

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data ?? EMPTY_ROWS,
    columns,
    globalFilterFn,
    getRowId: (r) => r.lot.id,
    state: { columnFilters, globalFilter: filters.q, columnVisibility },
    onColumnVisibilityChange: setColumnVisibility,
    initialState: {
      // Server đã sắp HSD tăng dần; giữ nguyên làm sắp xếp mặc định ở client.
      sorting: [{ id: 'expDate', desc: false }],
      pagination: { pageIndex: 0, pageSize: 15 },
    },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })
  const visibleCount = table.getVisibleLeafColumns().length
  const rows = table.getRowModel().rows
  const close = (open: boolean) => !open && setDialog(null)

  return (
    <div className='flex min-h-0 min-w-0 flex-1 flex-col gap-3'>
      <StockToolbar
        placeholder={beMode ? 'Tìm số lô, mã, tên hàng' : 'Tìm theo tên thuốc, mã thuốc, số lô'}
        right={<DataTableViewOptions table={table} />}
      />
      <StockStats rows={data ?? EMPTY_ROWS} />
      <div className='min-h-0 flex-1 overflow-hidden rounded-md border'>
        <Table className='min-w-3xl' containerClassName='h-full overflow-auto'>
          <TableHeader className={STICKY_TABLE_HEADER_CLASS}>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id} className='hover:bg-transparent'>
                {hg.headers.map((h) => (
                  <TableHead key={h.id} className={cn(STICKY_TABLE_HEAD_CELL_CLASS, h.column.columnDef.meta?.className)}>
                    {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading || !branchId ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={`skeleton-${i}`}>
                  <TableCell colSpan={visibleCount}><Skeleton className='h-8 w-full' /></TableCell>
                </TableRow>
              ))
            ) : rows.length ? (
              rows.map((row) => {
                const r = row.original
                // Chỉ chế độ BE có chi tiết lô (thông tin + sổ kho của lô đọc từ BE).
                const open = beMode && expandedId === row.id
                return (
                  <Fragment key={row.id}>
                    <TableRow
                      className={cn(
                        beMode && 'cursor-pointer',
                        // Lô đã hết hàng (chỉ có khi bật lọc) hiện mờ; lô hết hạn tô nền đỏ nhạt.
                        r.qtyOnHand === 0
                          ? 'opacity-60'
                          : expiryStatus(r.lot.expDate) === 'expired' && 'bg-destructive/5 hover:bg-destructive/10',
                        open && 'bg-primary/5 hover:bg-primary/5'
                      )}
                      onClick={beMode ? () => setExpandedId(open ? null : row.id) : undefined}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id} className={cn('py-2.5', cell.column.columnDef.meta?.className)}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                    {open && (
                      <TableRow className='hover:bg-transparent'>
                        <TableCell colSpan={visibleCount} className='p-0 whitespace-normal'>
                          <StockBatchRowDetail
                            row={r}
                            onStatus={(x, target) => setDialog({ kind: 'status', row: x, target })}
                            onRecall={(x) => setDialog({ kind: 'recall', row: x })}
                          />
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                )
              })
            ) : (
              <TableRow className='hover:bg-transparent'>
                <TableCell colSpan={visibleCount} className='text-muted-foreground h-24 text-center'>
                  {activeCount > 0 || filters.q ? 'Không có lô nào khớp điều kiện lọc' : 'Chi nhánh này chưa có tồn kho'}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <DataTablePagination table={table} className='mt-auto' />

      {dialog?.kind === 'status' && (
        <StockBatchStatusDialog row={dialog.row} initialTarget={dialog.target} onOpenChange={close} />
      )}
      {dialog?.kind === 'recall' && <StockBatchRecallDialog row={dialog.row} onOpenChange={close} />}
    </div>
  )
}
