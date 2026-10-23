import { type Column, type ColumnDef } from '@tanstack/react-table'
import type { StockBatchRow } from '@/api/contract'
import { formatMoney } from '@/lib/format-display'
import { DataTableColumnHeader } from '@/components/data-table'
import { BatchStatusBadge } from '@/components/stock-ledger/batch-status-badge'
import { StockBatchRowActions, type BatchActionHandlers } from './stock-batch-row-actions'
import { createStockColumns } from './stock-columns'

const header =
  (title: string) =>
  ({ column }: { column: Column<StockBatchRow, unknown> }) => (
    <DataTableColumnHeader column={column} title={title} />
  )

/**
 * Cột bảng tồn theo lô khi `stock` thật: cột mock + Trạng thái lô, Khả dụng, NCC, Giá nhập, menu thao tác.
 * Cột `batchStatus` vừa hiển thị vừa là cột lọc (cột lọc trái). Bấm dòng mở chi tiết ngay bên dưới.
 */
export function createStockBeColumns(
  formatQty: (row: StockBatchRow) => string,
  actions: BatchActionHandlers
): ColumnDef<StockBatchRow>[] {
  const base = createStockColumns(formatQty)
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
      // Tên NCC thường dài → cắt, rê chuột xem đủ (giữ bảng vừa khung).
      cell: ({ row }) => {
        const name = row.original.be?.supplierName
        return name ? <span className='block max-w-48 truncate' title={name}>{name}</span> : '—'
      },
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
      // Chặn click (cả mục menu trong portal — sự kiện React vẫn nổi lên đây) khỏi lan tới dòng → không bật/tắt chi tiết.
      cell: ({ row }) => (
        <div onClick={(e) => e.stopPropagation()}>
          <StockBatchRowActions row={row.original} {...actions} />
        </div>
      ),
    },
  ]
}
