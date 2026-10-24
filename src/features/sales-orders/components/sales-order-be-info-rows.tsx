import type { SalesOrderDetail } from '@/api/contract'
import { formatDateTime } from './sales-orders-columns'

const PENDING_NOTE = 'Đơn đang giữ hàng — tự huỷ sau 30 phút không thao tác'

/** Thông tin chỉ có ở đơn BE: ghi chú giữ hàng, lý do huỷ, người bán, mã giao dịch, đơn thuốc. */
export function SalesOrderBeInfoRows({ order }: { order: SalesOrderDetail }) {
  const rows: [string, string][] = []
  if (order.staffName) rows.push(['Người bán', order.staffName])
  if (order.transactionCode) rows.push(['Mã giao dịch', order.transactionCode])
  if (order.prescriptionCode || order.prescriberName) {
    rows.push([
      'Đơn thuốc',
      [order.prescriptionCode, order.prescriberName && `BS ${order.prescriberName}`]
        .filter(Boolean)
        .join(' · '),
    ])
  }

  return (
    <div className='space-y-2 text-sm'>
      {order.status === 'draft' && (
        <p className='rounded-md border border-amber-500/30 bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-400'>
          {PENDING_NOTE}
        </p>
      )}
      {order.status === 'voided' && (
        <p className='border-destructive/20 bg-destructive/10 text-destructive rounded-md border p-2 text-xs'>
          Lý do huỷ: {order.cancelReason ?? '—'}
          {order.cancelledAt ? ` · ${formatDateTime(order.cancelledAt)}` : ''}
        </p>
      )}
      {rows.length > 0 && (
        <dl className='space-y-1'>
          {rows.map(([k, v]) => (
            <div key={k} className='flex justify-between gap-4'>
              <dt className='text-muted-foreground'>{k}</dt>
              <dd className='text-end'>{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}
