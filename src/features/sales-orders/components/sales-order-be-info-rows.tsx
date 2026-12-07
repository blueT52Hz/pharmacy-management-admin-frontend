import { PAYMENT_METHOD_LABELS, type SalesOrderDetail } from '@/api/contract'
import { formatMoney } from '@/lib/format-display'
import { isOnBehalf, SYSTEM_ACTOR_ID } from '../order-ownership'
import { formatDateTime } from './sales-orders-columns'

const PENDING_NOTE = 'Đơn đang giữ hàng - chưa thu sau 30 phút kể từ lúc lập sẽ tự huỷ'

const OnBehalfBadge = ({ children }: { children: string }) => (
  <span className='ms-1 rounded bg-amber-500/15 px-1.5 text-xs font-medium text-amber-700 dark:text-amber-400'>
    {children}
  </span>
)

/**
 * Thông tin chỉ có ở đơn BE: ghi chú giữ hàng, lý do + người huỷ, lịch sử thu/hoàn từng lượt (khác người lập =
 * "Thu hộ", BE 20/11). Người lập/mã giao dịch/đơn thuốc nằm ở SalesOrderInfoGrid.
 */
export function SalesOrderBeInfoRows({
  order,
  section,
}: {
  order: SalesOrderDetail
  /** 'notices' = ghi chú giữ hàng/lý do huỷ; 'history' = lịch sử thu/hoàn (đặt cuối dialog). */
  section: 'notices' | 'history'
}) {
  const notices = section === 'notices'
  const history = section === 'history'
  return (
    <div className='space-y-2 text-sm'>
      {notices && order.status === 'draft' && (
        <p className='rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400'>
          {PENDING_NOTE}
        </p>
      )}
      {notices && order.status === 'voided' && (
        <p className='border-destructive/20 bg-destructive/10 text-destructive rounded-md border p-3 text-sm'>
          Lý do huỷ: {order.cancelReason ?? '-'}
          {order.cancelledAt ? ` · ${formatDateTime(order.cancelledAt)}` : ''}
          {order.cancelledByName && (
            <>
              {` · Người huỷ: ${order.cancelledById === SYSTEM_ACTOR_ID ? 'Hệ thống (tự huỷ)' : order.cancelledByName}`}
              {isOnBehalf(order, order.cancelledById) && (
                <OnBehalfBadge>Huỷ hộ</OnBehalfBadge>
              )}
            </>
          )}
        </p>
      )}
      {history && !!order.paymentHistory?.length && (
        <section className='space-y-2'>
          <h3 className='text-sm font-semibold'>Lịch sử thu / hoàn tiền</h3>
          <ul className='divide-y rounded-md border text-sm'>
            {order.paymentHistory.map((p) => {
              const refund = p.kind === 'refund'
              return (
                <li key={p.id} className='flex items-start justify-between gap-4 px-3 py-1.5'>
                  <div className='min-w-0'>
                    <div>
                      <span className={refund ? 'text-destructive font-medium' : 'font-medium text-emerald-600'}>
                        {refund ? 'Hoàn tiền' : 'Thu tiền'}
                      </span>{' '}
                      ({PAYMENT_METHOD_LABELS[p.method]})
                    </div>
                    <div className='text-muted-foreground text-xs'>
                      {[p.at ? formatDateTime(p.at) : null, p.byName].filter(Boolean).join(' - ')}
                      {isOnBehalf(order, p.byId) && (
                        <OnBehalfBadge>{refund ? 'Hoàn hộ' : 'Thu hộ'}</OnBehalfBadge>
                      )}
                    </div>
                  </div>
                  <span className={refund ? 'text-destructive font-medium tabular-nums' : 'font-medium tabular-nums'}>
                    {refund ? '−' : '+'}
                    {formatMoney(p.amount)}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
