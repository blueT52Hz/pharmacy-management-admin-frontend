import { type Column, type ColumnDef } from '@tanstack/react-table'
import { BATCH_STATUS_LABELS, type StockBatchRow } from '@/api/contract'
import { formatLotNumber } from '@/lib/default-lot'
import { formatMoney } from '@/lib/format-display'
import { DataTableColumnHeader } from '@/components/data-table'
import { BatchStatusBadge } from '@/components/stock-ledger/batch-status-badge'
import { StockBatchRowActions, type BatchActionHandlers } from './stock-batch-row-actions'
import { createStockColumns } from './stock-columns'

/** Lựa chọn cho lọc faceted "Trạng thái lô". */
export const BATCH_STATUS_OPTIONS = Object.entries(BATCH_STATUS_LABELS).map(
  ([value, label]) => ({ value, label })
)

const header =
  (title: string) =>
  ({ column }: { column: Column<StockBatchRow, unknown> }) => (
    <DataTableColumnHeader column={column} title={title} />
  )

/**
 * Cột bảng tồn theo lô khi `stock` thật: cột mock + Trạng thái lô, Khả dụng, NCC, Giá nhập, menu thao tác.
 * Cột `batchStatus` vừa hiển thị vừa là cột lọc faceted. Số lô là nút mở dialog chi tiết (bảng dùng chung
 * không có onRowClick, và file khung bảng không thuộc phạm vi task này).
 */
export function createStockBeColumns(
  formatQty: (row: StockBatchRow) => string,
  actions: BatchActionHandlers
): ColumnDef<StockBatchRow>[] {
  const base = createStockColumns(formatQty).map((col) =>
    col.id === 'lotNumber'
      ? {
          ...col,
          cell: ({ row }: { row: { original: StockBatchRow } }) => (
            <button
              type='button'
              className='font-mono text-sm underline-offset-2 hover:underline'
              onClick={() => actions.onDetail(row.original)}
            >
              {formatLotNumber(row.original.lot.lotNumber)}
            </button>
          ),
        }
      : col
  )
  // Chèn các cột BE ngay sau cột Tồn (trước Đơn vị gốc).
  const at = base.findIndex((c) => c.id === 'baseUnitName')
  const extra: ColumnDef<StockBatchRow>[] = [
    {
      id: 'batchStatus',
      accessorFn: (r) => r.be?.status ?? 'AVAILABLE',
      header: header('Trạng thái lô'),
      filterFn: 'arrIncludesSome',
      cell: ({ row }) => {
        const be = row.original.be
        return be ? (
          <BatchStatusBadge
            status={be.status}
            reason={be.blockedReason}
            blockedAt={be.blockedAt}
            blockedByName={be.blockedByName}
          />
        ) : null
      },
    },
    {
      id: 'availableQty',
      accessorFn: (r) => r.be?.availableQty ?? 0,
      header: header('Khả dụng'),
      cell: ({ row }) => {
        const be = row.original.be
        if (!be) return null
        return (
          <div className='flex flex-col'>
            <span className={be.isSellable ? 'font-medium' : 'text-muted-foreground font-medium'}>
              {be.availableQty.toLocaleString('vi-VN')}
            </span>
            {be.reservedQty > 0 && (
              <span className='text-muted-foreground text-xs'>
                đang giữ {be.reservedQty.toLocaleString('vi-VN')}
              </span>
            )}
          </div>
        )
      },
    },
    {
      id: 'supplierName',
      accessorFn: (r) => r.be?.supplierName ?? '',
      header: header('NCC'),
      cell: ({ row }) => row.original.be?.supplierName ?? '—',
    },
    {
      id: 'importPrice',
      accessorFn: (r) => r.be?.importPrice ?? 0,
      header: header('Giá nhập/đv gốc'),
      cell: ({ row }) => {
        const be = row.original.be
        return be ? formatMoney(be.importPrice) : null
      },
    },
  ]
  return [
    ...base.slice(0, at),
    ...extra,
    ...base.slice(at),
    {
      id: 'actions',
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => <StockBatchRowActions row={row.original} {...actions} />,
    },
  ]
}
