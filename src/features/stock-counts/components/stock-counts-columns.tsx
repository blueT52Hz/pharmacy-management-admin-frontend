import { type Column, type ColumnDef } from '@tanstack/react-table'
import { STOCK_COUNT_SCOPE_LABELS, type StockCountDetail } from '@/api/contract'
import { formatIsoDate } from '@/lib/format-display'
import { DataTableColumnHeader } from '@/components/data-table'
import { StockCountRowActions } from './stock-count-row-actions'
import { StockCountStatusBadge } from './stock-count-status-badge'
import { summarizeCount } from './stock-count-stats'

const header =
  (title: string) =>
  ({ column }: { column: Column<StockCountDetail, unknown> }) => (
    <DataTableColumnHeader column={column} title={title} />
  )

/** Số dòng lệch: thứ quản lý xem đầu tiên. Phiếu nháp chưa đếm nên chưa có nghĩa. */
const diffLinesOf = (c: StockCountDetail) =>
  c.status === 'draft' ? -1 : summarizeCount(c.lines).diffLines

export function createStockCountsColumns(): ColumnDef<StockCountDetail>[] {
  return [
    {
      accessorKey: 'code',
      header: header('Mã phiếu'),
      cell: ({ row }) => <span className='font-mono text-sm'>{row.original.code}</span>,
      enableHiding: false,
    },
    {
      accessorKey: 'countDate',
      header: header('Ngày kiểm'),
      cell: ({ row }) => formatIsoDate(row.original.countDate),
    },
    {
      id: 'scope',
      accessorFn: (c) => STOCK_COUNT_SCOPE_LABELS[c.scope],
      header: header('Phạm vi'),
    },
    {
      id: 'lineCount',
      accessorFn: (c) => c.lines.length,
      header: header('Số dòng'),
    },
    {
      id: 'diffLines',
      accessorFn: diffLinesOf,
      header: header('Số dòng lệch'),
      cell: ({ getValue }) => {
        const n = getValue<number>()
        if (n < 0) return <span className='text-muted-foreground'>—</span>
        return (
          <span className={n > 0 ? 'text-destructive font-medium' : 'text-muted-foreground'}>
            {n}
          </span>
        )
      },
    },
    {
      id: 'status',
      accessorFn: (c) => c.status,
      header: header('Trạng thái'),
      cell: ({ row }) => <StockCountStatusBadge status={row.original.status} />,
      enableSorting: false,
    },
    {
      id: 'actions',
      cell: ({ row }) => <StockCountRowActions count={row.original} />,
    },
  ]
}
