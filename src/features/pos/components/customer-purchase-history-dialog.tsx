import { useState } from 'react'
import { ArrowLeft, ChevronRight, HeartPulse, History, Receipt } from 'lucide-react'
import { SALES_ORDER_STATUS_LABELS, type CustomerOrderItem, type SalesOrderStatus } from '@/api/contract'
import { useCustomerOrders } from '@/api/hooks/use-customers'
import { useHealthRecords, useHealthRecordsEnabled } from '@/api/hooks/use-health-records'
import { useSalesOrder } from '@/api/hooks/use-sales-orders'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateTime } from '@/lib/format-display'
import { money } from '@/lib/format-money'
import { cn } from '@/lib/utils'
import { formatVnDate, formatVnTime } from '@/lib/vn-time'

const STATUS_STYLE: Record<SalesOrderStatus, string> = {
  completed: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  voided: 'border-red-200 bg-red-50 text-red-700',
  draft: 'border-border bg-muted text-muted-foreground',
}

function StatusBadge({ status }: { status: SalesOrderStatus }) {
  return <Badge variant='outline' className={cn('font-medium', STATUS_STYLE[status])}>{SALES_ORDER_STATUS_LABELS[status]}</Badge>
}

/** Nhóm các đơn (đã sắp mới -> cũ) theo ngày mua, giữ thứ tự. */
function groupByDay(items: CustomerOrderItem[]) {
  const groups: { day: string; orders: CustomerOrderItem[] }[] = []
  for (const order of items) {
    const day = formatVnDate(order.soldAt)
    const last = groups[groups.length - 1]
    if (last?.day === day) last.orders.push(order)
    else groups.push({ day, orders: [order] })
  }
  return groups
}

/** Ô ngày: số ngày to, tháng nhỏ bên dưới. `day` dạng dd/MM/yyyy. */
function DayTile({ day }: { day: string }) {
  const [dd, mm, yyyy] = day.split('/')
  return (
    <div className='bg-primary/10 text-primary flex size-14 shrink-0 flex-col items-center justify-center rounded-xl leading-none'>
      <span className='text-xl font-bold tabular-nums'>{dd}</span>
      <span className='mt-1 text-[10px] font-medium'>Th{mm}/{yyyy?.slice(2)}</span>
    </div>
  )
}

/** Danh sách các lần mua của khách: nhóm theo ngày mua, mỗi đơn một thẻ. Bấm một đơn để xem chi tiết. */
function OrderList({ customerId, onPick }: { customerId: string; onPick: (order: CustomerOrderItem) => void }) {
  const [page, setPage] = useState(1)
  const { data, isLoading, isError, refetch } = useCustomerOrders(customerId, page)
  if (isError && !data)
    return (
      <div className='py-10 text-center text-sm'>
        <p className='text-destructive'>Không tải được lịch sử mua hàng</p>
        <Button variant='link' size='sm' onClick={() => refetch()}>Thử lại</Button>
      </div>
    )
  if (isLoading || !data)
    return <div className='space-y-3'><Skeleton className='h-16 rounded-xl' /><Skeleton className='h-16 rounded-xl' /></div>
  if (data.total === 0)
    return (
      <div className='text-muted-foreground flex flex-col items-center gap-2 py-12 text-sm'>
        <Receipt className='size-8 opacity-40' />
        Khách chưa có hoá đơn
      </div>
    )
  const last = Math.ceil(data.total / data.pageSize)
  return (
    <div className='space-y-4'>
      <div className='space-y-4'>
        {groupByDay(data.items).map((g) => (
          <section key={g.day} className='flex gap-3'>
            <DayTile day={g.day} />
            <ul className='min-w-0 flex-1 space-y-2'>
              {g.orders.map((o) => (
                <li key={o.id}>
                  <button type='button' onClick={() => onPick(o)}
                    className='group hover:border-primary/40 hover:bg-accent/40 flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-start transition-all hover:shadow-sm'>
                    <span className='min-w-0 flex-1'>
                      <span className='block text-sm font-semibold'>{o.code}</span>
                      <span className='text-muted-foreground block truncate text-xs'>
                        {formatVnTime(o.soldAt)} - {o.branchName}
                      </span>
                    </span>
                    {o.status !== 'completed' && <StatusBadge status={o.status} />}
                    <span className='text-sm font-semibold tabular-nums'>{money(o.total)}</span>
                    <ChevronRight className='text-muted-foreground size-4 transition-transform group-hover:translate-x-0.5' />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {last > 1 && (
        <div className='flex items-center justify-between border-t pt-3 text-sm'>
          <span className='text-muted-foreground'>Trang {page}/{last} - {data.total} hoá đơn</span>
          <div className='flex gap-2'>
            <Button variant='outline' size='sm' disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</Button>
            <Button variant='outline' size='sm' disabled={page >= last} onClick={() => setPage(page + 1)}>Sau</Button>
          </div>
        </div>
      )}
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
    <div className='space-y-4 text-sm'>
      <Button variant='ghost' size='sm' className='-ms-2' onClick={onBack}>
        <ArrowLeft className='size-4' /> Danh sách ngày mua
      </Button>

      <div className='bg-muted/40 flex items-start justify-between gap-3 rounded-xl border p-4'>
        <div className='space-y-1'>
          <div className='flex items-center gap-2'>
            <p className='text-base font-semibold'>{order.code}</p>
            <StatusBadge status={order.status} />
          </div>
          <p className='text-muted-foreground text-xs'>
            {formatVnDate(order.soldAt)} {formatVnTime(order.soldAt)} - {order.branchName}
          </p>
        </div>
        <div className='text-end'>
          <p className='text-muted-foreground text-xs'>Tổng cộng</p>
          <p className='text-lg font-bold tabular-nums'>{money(order.total)}</p>
        </div>
      </div>

      {isError ? (
        <p className='text-destructive'>Không tải được chi tiết đơn</p>
      ) : isLoading || !detail ? (
        <Skeleton className='h-24 rounded-xl' />
      ) : (
        <ul className='divide-y rounded-xl border'>
          {detail.lines.map((l) => (
            <li key={l.id} className='flex items-center gap-3 px-4 py-2.5'>
              <div className='min-w-0 flex-1'>
                <p className='font-medium'>{l.drugName ?? l.drugId}</p>
                {l.forWhom && <Badge variant='secondary' className='mt-1 font-normal'>Mua cho: {l.forWhom}</Badge>}
              </div>
              <span className='text-muted-foreground tabular-nums'>{l.qty} {l.unitName ?? ''}</span>
              <span className='w-24 text-end font-medium tabular-nums'>{money(l.lineAmount)}</span>
            </li>
          ))}
        </ul>
      )}

      {healthEnabled && (
        <section className='space-y-2'>
          <h4 className='flex items-center gap-1.5 font-semibold'>
            <HeartPulse className='text-primary size-4' /> Bệnh sử khai kèm đơn này
          </h4>
          {records.isLoading ? (
            <Skeleton className='h-12 rounded-xl' />
          ) : declared.length === 0 ? (
            <p className='text-muted-foreground rounded-xl border border-dashed px-4 py-3'>Đơn này không có bệnh sử khai kèm</p>
          ) : (
            <ul className='space-y-2'>
              {declared.map((r) => (
                <li key={r.id} className='border-primary/60 bg-muted/30 rounded-lg border-l-2 py-2 pe-3 ps-3'>
                  <div className='text-muted-foreground flex flex-wrap items-center gap-2 text-xs'>
                    <Badge variant='secondary' className='font-normal'>Mua cho: {r.forWhom || 'Không ghi'}</Badge>
                    <span>{formatDateTime(r.createdAt)}</span>
                  </div>
                  <p className='mt-1 whitespace-pre-wrap'>{r.content}</p>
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
      <DialogContent className='max-h-[85vh] max-w-2xl gap-5 overflow-y-auto p-6'>
        <DialogHeader>
          <DialogTitle className='flex items-center gap-2'>
            <span className='bg-primary/10 text-primary flex size-8 items-center justify-center rounded-lg'><History className='size-4' /></span>
            Lịch sử mua hàng - {customerName}
          </DialogTitle>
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
