import { type Column, type ColumnDef } from '@tanstack/react-table'
import type { StockTransferDetail } from '@/api/contract'
import { formatIsoDate } from '@/lib/format-display'
import { DataTableColumnHeader } from '@/components/data-table'
import { TransferRowActions } from './transfer-row-actions'
import { TransferStatusBadge } from './transfer-status-badge'
import { DqgLockedBadge } from '@/components/stock-doc/dqg-locked-badge'

export type TransferDirection = 'outgoing' | 'incoming'

const header =
  (title: string, className?: string) =>
  ({ column }: { column: Column<StockTransferDetail, unknown> }) => (
    <DataTableColumnHeader column={column} title={title} className={className} />
  )

/**
 * Cột "đối tác" là chi nhánh NHẬN ở tab chuyển đi, chi nhánh GỬI ở tab chuyển đến.
 * `partnerName` tra tên theo id vì danh sách phiếu chỉ có id.
 */
export function createTransfersColumns(
  direction: TransferDirection,
  partnerName: (id: string) => string
): ColumnDef<StockTransferDetail>[] {
  const partnerId = (t: StockTransferDetail) =>
    direction === 'outgoing' ? t.toBranchId : t.fromBranchId

  return [
    {
      accessorKey: 'code',
      header: header('Mã phiếu'),
      cell: ({ row }) => <span className='font-mono text-sm'>{row.original.code}</span>,
      enableHiding: false,
    },
    {
      accessorKey: 'requestedAt',
      header: header('Ngày tạo'),
      cell: ({ row }) => formatIsoDate(row.original.requestedAt.slice(0, 10)),
    },
    {
      id: 'partner',
      accessorFn: (t) => partnerName(partnerId(t)),
      header: header(direction === 'outgoing' ? 'Chi nhánh nhận' : 'Chi nhánh gửi'),
    },
    {
      id: 'lineCount',
      // F10: dòng tóm tắt chưa có `lines` → số dòng theo `summaryItemCount`.
      accessorFn: (t) => (t.lines.length > 0 ? t.lines.length : (t.summaryItemCount ?? 0)),
      header: header('Số dòng', 'justify-end text-end'),
      meta: { className: 'text-end tabular-nums' },
      enableSorting: false,
    },
    {
      id: 'totalQty',
      accessorFn: (t) => t.lines.reduce((sum, l) => sum + l.qtyInBase, 0),
      header: header('Tổng số lượng', 'justify-end text-end'),
      meta: { className: 'text-end tabular-nums' },
      // Chi tiết phiếu đang tải (BE chưa trả tổng SL ở danh sách — B3) → "…".
      cell: ({ row, getValue }) =>
        row.original.lines.length === 0 && (row.original.summaryItemCount ?? 0) > 0 ? (
          <span className='text-muted-foreground'>…</span>
        ) : (
          getValue<number>().toLocaleString('vi-VN')
        ),
    },
    {
      id: 'status',
      accessorFn: (t) => t.status,
      header: header('Trạng thái'),
      cell: ({ row }) => (
        <span className='inline-flex flex-wrap items-center gap-1.5'>
          <TransferStatusBadge status={row.original.status} />
          <DqgLockedBadge doc={row.original} />
        </span>
      ),
      enableSorting: false,
    },
    {
      id: 'actions',
      cell: ({ row }) => (
        <TransferRowActions transfer={row.original} direction={direction} />
      ),
    },
  ]
}
