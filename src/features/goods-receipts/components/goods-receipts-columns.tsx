import { type Column, type ColumnDef } from '@tanstack/react-table'
import {
  GOODS_RECEIPT_STATUS_LABELS,
  type GoodsReceiptStatus,
  type GoodsReceiptWithLines,
} from '@/api/contract'
import { formatIsoDate, formatMoney } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { DataTableColumnHeader } from '@/components/data-table'
import { DataTableRowActions } from './data-table-row-actions'

const header =
  (title: string) =>
  ({ column }: { column: Column<GoodsReceiptWithLines, unknown> }) => (
    <DataTableColumnHeader column={column} title={title} />
  )

const STATUS_CLASS: Record<GoodsReceiptStatus, string> = {
  draft: 'bg-muted text-muted-foreground',
  confirmed:
    'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400',
  cancelled: 'bg-destructive/10 text-destructive border-destructive/20',
}

/** Cột "Còn nợ" NCC — chỉ khi có quyền xem công nợ. */
const debtColumn: ColumnDef<GoodsReceiptWithLines> = {
  accessorKey: 'debtAmount',
  header: header('Còn nợ'),
  cell: ({ row }) =>
    row.original.status === 'confirmed' ? (
      <span className={cn('tabular-nums', row.original.debtAmount > 0 && 'text-destructive')}>
        {formatMoney(row.original.debtAmount)}
      </span>
    ) : (
      <span className='text-muted-foreground'>—</span>
    ),
}

/** supplierName tra tên NCC theo id (danh sách NCC tải riêng). showDebt: có supplier_debt:view. */
export function createGoodsReceiptsColumns(
  supplierName: (id: string) => string,
  showDebt: boolean
): ColumnDef<GoodsReceiptWithLines>[] {
  return [
    {
      accessorKey: 'code',
      header: header('Mã phiếu'),
      cell: ({ row }) => (
        <span className='font-mono text-sm'>{row.original.code}</span>
      ),
      enableHiding: false,
    },
    {
      accessorKey: 'receiptDate',
      header: header('Ngày nhập'),
      cell: ({ row }) => formatIsoDate(row.original.receiptDate),
    },
    {
      id: 'supplier',
      accessorFn: (r) => supplierName(r.supplierId),
      header: header('Nhà cung cấp'),
    },
    {
      id: 'invoiceNo',
      accessorFn: (r) => r.invoiceNo ?? '',
      header: header('Số hoá đơn'),
      cell: ({ row }) => row.original.invoiceNo || '—',
      enableSorting: false,
    },
    {
      id: 'lineCount',
      accessorFn: (r) => r.lines.length,
      header: header('Số dòng'),
      enableSorting: false,
    },
    {
      accessorKey: 'totalAmount',
      header: header('Tổng tiền'),
      cell: ({ row }) => (
        <span className='font-medium'>{formatMoney(row.original.totalAmount)}</span>
      ),
    },
    ...(showDebt ? [debtColumn] : []),
    {
      // id 'status' khớp với FacetedFilter ở toolbar.
      id: 'status',
      accessorFn: (r) => r.status,
      filterFn: 'arrIncludesSome',
      header: header('Trạng thái'),
      cell: ({ row }) => (
        <Badge variant='outline' className={cn(STATUS_CLASS[row.original.status])}>
          {GOODS_RECEIPT_STATUS_LABELS[row.original.status]}
        </Badge>
      ),
      enableSorting: false,
    },
    {
      id: 'actions',
      cell: ({ row }) => <DataTableRowActions row={row} />,
    },
  ]
}
