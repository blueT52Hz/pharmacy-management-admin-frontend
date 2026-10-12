import { type Column, type ColumnDef } from '@tanstack/react-table'
import {
  PAYMENT_METHOD_LABELS,
  SALES_ORDER_STATUS_LABELS,
  type SalesOrderDetail,
  type SalesOrderStatus,
} from '@/api/contract'
import { formatMoney } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { DataTableColumnHeader } from '@/components/data-table'
import { DataTableRowActions } from './data-table-row-actions'

const header =
  (title: string) =>
  ({ column }: { column: Column<SalesOrderDetail, unknown> }) => (
    <DataTableColumnHeader column={column} title={title} />
  )

export const SALES_ORDER_STATUS_CLASS: Record<SalesOrderStatus, string> = {
  draft: 'bg-muted text-muted-foreground',
  completed:
    'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400',
  voided: 'bg-destructive/10 text-destructive border-destructive/20',
}

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { hour12: false })

/** customerName tra tên khách theo id (danh sách khách tải riêng). */
export function createSalesOrdersColumns(
  customerName: (id?: string) => string
): ColumnDef<SalesOrderDetail>[] {
  return [
    {
      accessorKey: 'code',
      header: header('Mã hoá đơn'),
      cell: ({ row }) => (
        <span className='font-mono text-sm'>{row.original.code}</span>
      ),
      enableHiding: false,
    },
    {
      accessorKey: 'soldAt',
      header: header('Thời điểm bán'),
      cell: ({ row }) => formatDateTime(row.original.soldAt),
    },
    {
      id: 'customer',
      accessorFn: (o) => customerName(o.customerId),
      header: header('Khách hàng'),
    },
    {
      id: 'lineCount',
      accessorFn: (o) => o.lines.length,
      header: header('Số mặt hàng'),
      enableSorting: false,
    },
    {
      accessorKey: 'total',
      header: header('Tổng tiền'),
      cell: ({ row }) => (
        <span className='font-medium'>{formatMoney(row.original.total)}</span>
      ),
    },
    {
      id: 'paymentMethod',
      accessorFn: (o) => PAYMENT_METHOD_LABELS[o.paymentMethod],
      header: header('Thanh toán'),
      enableSorting: false,
    },
    {
      // Tên bảng giá chụp lúc bán — ẩn mặc định (bật qua "Hiển thị").
      id: 'priceBookName',
      accessorFn: (o) => o.priceBookName ?? 'Bảng giá chung',
      header: header('Bảng giá'),
      meta: { label: 'Bảng giá' },
      enableSorting: false,
      cell: ({ row }) =>
        row.original.priceBookName ?? <span className='text-muted-foreground'>Bảng giá chung</span>,
    },
    {
      // id 'status' khớp với FacetedFilter ở toolbar.
      id: 'status',
      accessorFn: (o) => o.status,
      filterFn: 'arrIncludesSome',
      header: header('Trạng thái'),
      cell: ({ row }) => (
        <Badge
          variant='outline'
          className={cn(SALES_ORDER_STATUS_CLASS[row.original.status])}
        >
          {SALES_ORDER_STATUS_LABELS[row.original.status]}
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
