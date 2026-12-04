import { type Column, type ColumnDef } from '@tanstack/react-table'
import {
  PAYMENT_METHOD_LABELS,
  SALES_ORDER_STATUS_LABELS,
  type SalesOrderDetail,
  type SalesOrderStatus,
} from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { formatMoney } from '@/lib/format-display'
import { formatVnDateTime } from '@/lib/vn-time'
import { cn } from '@/lib/utils'
import { BeMissing } from '@/components/be-missing'
import { Badge } from '@/components/ui/badge'
import { DataTableColumnHeader } from '@/components/data-table'
import { DataTableRowActions } from './data-table-row-actions'
import { SalesOrderCodeLink } from './sales-order-code-link'
import { DqgLockedBadge } from '@/components/stock-doc/dqg-locked-badge'

const header =
  (title: string, className?: string) =>
  ({ column }: { column: Column<SalesOrderDetail, unknown> }) => (
    <DataTableColumnHeader column={column} title={title} className={className} />
  )

export const SALES_ORDER_STATUS_CLASS: Record<SalesOrderStatus, string> = {
  draft: 'bg-muted text-muted-foreground',
  completed:
    'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400',
  voided: 'bg-destructive/10 text-destructive border-destructive/20',
}

/** 'dd/MM/yyyy HH:mm:ss' theo giờ VN (không phụ thuộc múi giờ máy). */
export const formatDateTime = (iso: string) => formatVnDateTime(iso, { seconds: true })

/** Chế độ BE: nháp = đơn PENDING chờ thu tiền, voided = CANCELLED. */
const BE_STATUS_LABELS: Record<SalesOrderStatus, string> = {
  draft: 'Chờ thu',
  completed: 'Hoàn tất',
  voided: 'Đã huỷ',
}
export const salesOrderStatusLabel = (s: SalesOrderStatus) =>
  isRealDomain('sales-order') ? BE_STATUS_LABELS[s] : SALES_ORDER_STATUS_LABELS[s]

/** customerName tra tên khách theo id (danh sách khách tải riêng). Chế độ BE: không sort, thông tin khách/bảng giá từ BE. */
export function createSalesOrdersColumns(
  customerName: (id?: string) => string
): ColumnDef<SalesOrderDetail>[] {
  const cols = buildColumns(customerName)
  // BE luôn trả mới nhất trước, không hỗ trợ sort (R10).
  return isRealDomain('sales-order')
    ? cols.map((c) => ({ ...c, enableSorting: false }))
    : cols
}

function buildColumns(
  customerName: (id?: string) => string
): ColumnDef<SalesOrderDetail>[] {
  const be = isRealDomain('sales-order')
  const bookMissing = be && !isRealDomain('price-book')
  return [
    {
      accessorKey: 'code',
      header: header('Mã hoá đơn'),
      cell: ({ row }) => <SalesOrderCodeLink order={row.original} />,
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
      cell: ({ row }) =>
        be ? (
          <div>
            <div>{row.original.customerName ?? 'Khách lẻ'}</div>
            {row.original.customerPhone && (
              <div className='text-muted-foreground text-xs'>{row.original.customerPhone}</div>
            )}
          </div>
        ) : (
          customerName(row.original.customerId)
        ),
    },
    {
      id: 'lineCount',
      accessorFn: (o) => o.lineCount ?? o.lines.length,
      header: header('Số mặt hàng', 'text-end'),
      enableSorting: false,
      meta: { label: 'Số mặt hàng', className: 'text-end tabular-nums' },
    },
    {
      accessorKey: 'total',
      header: header('Tổng tiền', 'justify-end'),
      meta: { label: 'Tổng tiền', className: 'text-end tabular-nums' },
      cell: ({ row }) => (
        <span className='font-medium'>{formatMoney(row.original.total)}</span>
      ),
    },
    {
      id: 'paymentMethod',
      accessorFn: (o) => PAYMENT_METHOD_LABELS[o.paymentMethod],
      header: header('Thanh toán'),
      enableSorting: false,
      // BE: đơn PENDING chưa có phiếu thu ('cash' chỉ giữ chỗ, R11).
      cell: ({ row }) =>
        be && row.original.status === 'draft' ? (
          <span className='text-muted-foreground'>Chưa thu</span>
        ) : (
          PAYMENT_METHOD_LABELS[row.original.paymentMethod]
        ),
    },
    {
      // Tên bảng giá chụp lúc bán — ẩn mặc định (bật qua "Hiển thị").
      id: 'priceBookName',
      accessorFn: (o) => o.priceBookName ?? 'Bảng giá chung',
      header: header('Bảng giá'),
      meta: { label: 'Bảng giá' },
      enableSorting: false,
      cell: ({ row }) =>
        bookMissing ? (
          <BeMissing>Bảng giá chung</BeMissing>
        ) : (
          (row.original.priceBookName ?? <span className='text-muted-foreground'>Bảng giá chung</span>)
        ),
    },
    {
      // id 'status' khớp với FacetedFilter ở toolbar.
      id: 'status',
      accessorFn: (o) => o.status,
      filterFn: 'arrIncludesSome',
      header: header('Trạng thái'),
      cell: ({ row }) => (
        <span className='inline-flex flex-wrap items-center gap-1.5'>
          <Badge
            variant='outline'
            className={cn(SALES_ORDER_STATUS_CLASS[row.original.status])}
          >
            {salesOrderStatusLabel(row.original.status)}
          </Badge>
          <DqgLockedBadge doc={row.original} />
        </span>
      ),
      enableSorting: false,
    },
    {
      id: 'actions',
      cell: ({ row }) => <DataTableRowActions row={row} />,
    },
  ]
}
