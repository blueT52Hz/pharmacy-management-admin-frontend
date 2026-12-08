import { useState } from 'react'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { SALES_ORDER_STATUS_LABELS, type CustomerOrderItem } from '@/api/contract'
import { useCustomerOrders } from '@/api/hooks/use-customers'
import { useHealthRecords, useHealthRecordsEnabled } from '@/api/hooks/use-health-records'
import { useSalesOrder } from '@/api/hooks/use-sales-orders'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateTime } from '@/lib/format-display'
import { money } from '@/lib/format-money'
import { formatVnDate } from '@/lib/vn-time'

const dayOf = (iso: string) => formatVnDate(iso)

/** Danh sách các lần mua của khách: mỗi dòng một đơn, nhóm theo ngày mua. Bấm một đơn để xem chi tiết. */
function OrderList({ customerId, onPick }: { customerId: string; onPick: (order: CustomerOrderItem) => void }) {
  const [page, setPage] = useState(1)
  const { data, isLoading, isError, refetch } = useCustomerOrders(customerId, page)
  if (isError && !data)
    return (
      <div className='py-8 text-center text-sm'>
        <p className='text-destructive'>Không tải được lịch sử mua hàng</p>
        <Button variant='link' size='sm' onClick={() => refetch()}>Thử lại</Button>
      </div>
    )
  if (isLoading || !data) return <Skeleton className='h-32' />
  if (data.total === 0) return <p className='text-muted-foreground py-8 text-center text-sm'>Khách chưa có hoá đơn</p>
  const last = Math.ceil(data.total / data.pageSize)
  return (
    <div className='space-y-2'>
      <ul className='divide-y rounded-md border'>
        {data.items.map((o, i) => {
          const day = dayOf(o.soldAt)
          const showDay = i === 0 || day !== dayOf(data.items[i - 1].soldAt)
          return (
            <li key={o.id}>
              {showDay && <p className='bg-muted/50 px-3 py-1 text-xs font-semibold'>Ngày {day}</p>}
              <button type='button' onClick={() => onPick(o)}
                className='hover:bg-accent flex w-full items-center gap-3 px-3 py-2 text-start text-sm'>
                <span className='min-w-0 flex-1'>
                  <span className='font-medium'>{o.code}</span>
                  <span className='text-muted-foreground'> - {formatDocDateTime(o.soldAt)} - {o.branchName}</span>
                </span>
                <span className='tabular-nums'>{money(o.total)}</span>
                {o.status !== 'completed' && <Badge variant='outline'>{SALES_ORDER_STATUS_LABELS[o.status]}</Badge>}
                <ChevronRight className='text-muted-foreground size-4' />
              </button>
            </li>
          )
        })}
      </ul>
      <div className='flex items-center gap-2 text-sm'>
        <Button variant='outline' size='sm' disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</Button>
        <Button variant='outline' size='sm' disabled={page >= last} onClick={() => setPage(page + 1)}>Sau</Button>
        <span className='text-muted-foreground'>Trang {page}/{last} - {data.total} hoá đơn</span>
      </div>
    </div>
  )
}

/** Chi tiết một đơn: các dòng thuốc và bệnh sử khách đã khai kèm đơn đó (nếu người dùng được xem bệnh sử). */
function OrderDetail({ customerId, order, onBack }: { customerId: string; order: CustomerOrderItem; onBack: () => void }) {
  const { data: detail, isLoading, isError } = useSalesOrder(order.id)
  const healthEnabled = useHealthRecordsEnabled()
  const records = useHealthRecords(customerId)
  const declared = (records.data ?? []).filter((r) => r.orderId === order.id)

  return (
    <div className='space-y-3 text-sm'>
      <Button variant='ghost' size='sm' onClick={onBack}><ArrowLeft className='size-4' /> Danh sách ngày mua</Button>
      <div>
        <p className='font-semibold'>{order.code} - {SALES_ORDER_STATUS_LABELS[order.status]}</p>
        <p className='text-muted-foreground text-xs'>{formatDocDateTime(order.soldAt)} - {order.branchName}</p>
      </div>
      {isError ? (
        <p className='text-destructive'>Không tải được chi tiết đơn</p>
      ) : isLoading || !detail ? (
        <Skeleton className='h-24' />
      ) : (
        <table className='w-full rounded-md border text-sm'>
          <thead className='bg-muted/50 text-muted-foreground text-xs'>
            <tr className='[&>th]:px-3 [&>th]:py-1.5 [&>th]:text-start'>
              <th>Thuốc</th><th>Mua cho</th><th className='!text-end'>SL</th><th className='!text-end'>Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            {detail.lines.map((l) => (
              <tr key={l.id} className='border-t [&>td]:px-3 [&>td]:py-1.5'>
                <td>{l.drugName ?? l.drugId}</td>
                <td>{l.forWhom || '-'}</td>
                <td className='text-end tabular-nums'>{l.qty} {l.unitName ?? ''}</td>
                <td className='text-end tabular-nums'>{money(l.lineAmount)}</td>
              </tr>
            ))}
            <tr className='border-t font-semibold [&>td]:px-3 [&>td]:py-1.5'>
              <td colSpan={3}>Tổng cộng</td>
              <td className='text-end tabular-nums'>{money(detail.total)}</td>
            </tr>
          </tbody>
        </table>
      )}
      {healthEnabled && (
        <section className='space-y-1.5'>
          <h4 className='font-semibold'>Bệnh sử khai kèm đơn này</h4>
          {records.isLoading ? (
            <Skeleton className='h-12' />
          ) : declared.length === 0 ? (
            <p className='text-muted-foreground'>Đơn này không có bệnh sử khai kèm</p>
          ) : (
            <ul className='space-y-1.5'>
              {declared.map((r) => (
                <li key={r.id} className='rounded-md border p-2'>
                  <p className='text-muted-foreground text-xs'>Mua cho: {r.forWhom || 'Không ghi'} - {formatDateTime(r.createdAt)}</p>
                  <p className='whitespace-pre-wrap'>{r.content}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}

/** Modal "Lịch sử mua hàng" của khách đang chọn ở POS: danh sách ngày mua, bấm vào xem đơn và bệnh sử khai kèm. */
export function CustomerPurchaseHistoryDialog({ customerId, customerName, open, onOpenChange }: {
  customerId: string
  customerName: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [picked, setPicked] = useState<CustomerOrderItem | null>(null)
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) setPicked(null); onOpenChange(next) }}>
      <DialogContent className='max-h-[85vh] max-w-2xl overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>Lịch sử mua hàng - {customerName}</DialogTitle>
          <DialogDescription>Chọn một ngày mua để xem chi tiết đơn và bệnh sử đã khai.</DialogDescription>
        </DialogHeader>
        {/* Chỉ dựng khi mở: không gọi API khi chưa ai bấm xem. */}
        {open && (picked
          ? <OrderDetail customerId={customerId} order={picked} onBack={() => setPicked(null)} />
          : <OrderList customerId={customerId} onPick={setPicked} />)}
      </DialogContent>
    </Dialog>
  )
}
