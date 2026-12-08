import { useState } from 'react'
import { ChevronRight, Receipt } from 'lucide-react'
import type { CustomerOrderItem } from '@/api/contract'
import { useCustomerOrders } from '@/api/hooks/use-customers'
import { useHealthRecords, useHealthRecordsEnabled } from '@/api/hooks/use-health-records'
import { useSalesOrder } from '@/api/hooks/use-sales-orders'
import { DataTablePagination } from '@/components/data-table/pagination'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { HealthRecordList } from '@/features/customers/components/health-record-list'
import { useServerPaginationTable } from '@/features/interaction-catalog/components/use-server-pagination-table'
import { SALES_ORDER_STATUS_CLASS, salesOrderStatusLabel } from '@/features/sales-orders/components/sales-orders-columns'
import { money } from '@/lib/format-money'
import { cn } from '@/lib/utils'

/** Phần mở rộng dưới dòng đơn: các dòng thuốc, rồi bệnh sử khách đã khai có hiệu lực lúc mua (nếu được xem bệnh sử). */
function OrderExpanded({ customerId, order }: { customerId: string; order: CustomerOrderItem }) {
  const { data: detail, isLoading, isError } = useSalesOrder(order.id)
  const healthEnabled = useHealthRecordsEnabled()
  const records = useHealthRecords(customerId)
  // Bệnh sử có hiệu lực lúc mua: khai trước giờ lập đơn (hoặc khai kèm chính đơn này) và chưa bị đánh dấu "không còn đúng".
  const soldAt = new Date(order.soldAt).getTime()
  const declared = (records.data ?? []).filter(
    (r) =>
      (r.orderId === order.id || new Date(r.createdAt).getTime() <= soldAt) &&
      (!r.invalidatedAt || new Date(r.invalidatedAt).getTime() > soldAt)
  )

  return (
    <div className='border-l-primary space-y-4 border-l-2 px-4 py-3 text-sm'>
      {isError ? (
        <p className='text-destructive'>Không tải được chi tiết đơn</p>
      ) : isLoading || !detail ? (
        <Skeleton className='h-20' />
      ) : (
        <div className='bg-background overflow-auto rounded-md border'>
          <table className='w-full text-sm'>
            <thead className='bg-muted/50 text-muted-foreground text-xs'>
              <tr className='[&>th]:px-3 [&>th]:py-2 [&>th]:text-start [&>th]:font-semibold'>
                <th>Thuốc</th><th className='!text-end'>SL</th><th className='!text-end'>Thành tiền</th>
              </tr>
            </thead>
            <tbody>
              {detail.lines.map((l) => (
                <tr key={l.id} className='border-t align-top [&>td]:px-3 [&>td]:py-2'>
                  <td>
                    <div className='font-medium'>{l.drugName ?? l.drugId}</div>
                    {l.forWhom && <div className='text-muted-foreground text-xs'>Mua cho: {l.forWhom}</div>}
                  </td>
                  <td className='text-end whitespace-nowrap tabular-nums'>{l.qty} {l.unitName?.toLowerCase() ?? ''}</td>
                  <td className='text-end font-medium tabular-nums'>{money(l.lineAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {healthEnabled && (
        <div className='space-y-2'>
          <p className='text-muted-foreground text-xs font-semibold'>Bệnh sử đã khai tại thời điểm mua</p>
          {records.isLoading ? (
            <Skeleton className='h-12' />
          ) : declared.length === 0 ? (
            <p className='text-muted-foreground'>Khách chưa khai bệnh sử trước lần mua này</p>
          ) : (
            <HealthRecordList records={declared} />
          )}
        </div>
      )}
    </div>
  )
}

/** Thân modal: bảng hoá đơn của khách (phân trang), bấm một dòng để mở chi tiết ngay bên dưới; mặc định mở đơn mới nhất. */
function HistoryBody({ customerId }: { customerId: string }) {
  const [page, setPage] = useState(1)
  // undefined = chưa chọn (mở đơn đầu trang), null = người dùng đã đóng hết.
  const [openId, setOpenId] = useState<string | null | undefined>(undefined)
  const { data, isLoading, isError, isPlaceholderData, refetch } = useCustomerOrders(customerId, page)
  // Cùng DataTablePagination với các trang danh sách; cỡ trang do API cố định nên ẩn ô chọn số dòng.
  const table = useServerPaginationTable({
    page,
    pageSize: data?.pageSize ?? 10,
    pageCount: data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1,
    locked: isPlaceholderData,
    onChange: (next) => { setPage(next); setOpenId(undefined) },
  })
  if (isError && !data)
    return (
      <div className='py-8 text-center text-sm'>
        <p className='text-destructive'>Không tải được lịch sử mua hàng</p>
        <Button variant='link' size='sm' onClick={() => refetch()}>Thử lại</Button>
      </div>
    )
  if (isLoading || !data) return <Skeleton className='h-40' />
  if (data.total === 0)
    return (
      <div className='text-muted-foreground flex flex-col items-center gap-2 py-12 text-sm'>
        <Receipt className='size-7 opacity-40' />
        Khách chưa có hoá đơn
      </div>
    )
  const activeId = openId === undefined ? data.items[0].id : openId

  return (
    <div className='@container/content flex min-h-0 flex-1 flex-col gap-3'>
      {/* Vùng cuộn riêng: modal giữ cỡ cố định, chi tiết dài thì cuộn trong khung. */}
      <div className='bg-background min-h-0 flex-1 overflow-auto rounded-md border'>
        <table className='w-full text-sm'>
          <thead className='bg-muted/50 text-muted-foreground text-xs'>
            <tr className='[&>th]:px-3 [&>th]:py-2 [&>th]:text-start [&>th]:font-semibold'>
              <th>Mã hoá đơn</th><th>Thời gian</th><th>Chi nhánh</th><th className='!text-end'>Tổng cộng</th><th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((o) => {
              const open = o.id === activeId
              return (
                <OrderRows key={o.id} open={open} order={o} customerId={customerId}
                  onToggle={() => setOpenId(open ? null : o.id)} />
              )
            })}
          </tbody>
        </table>
      </div>
      <DataTablePagination table={table} showPageSize={false} className='shrink-0 px-0' />
    </div>
  )
}

/** Một hoá đơn = dòng tóm tắt + (khi mở) dòng chi tiết trải hết bề ngang bảng. */
function OrderRows({ order: o, open, customerId, onToggle }: {
  order: CustomerOrderItem
  open: boolean
  customerId: string
  onToggle: () => void
}) {
  return (
    <>
      <tr className={cn('cursor-pointer border-t transition-colors [&>td]:px-3 [&>td]:py-2', open ? 'bg-primary/5' : 'hover:bg-muted/50')}
        onClick={onToggle}>
        <td>
          <button type='button' aria-expanded={open} onClick={(e) => { e.stopPropagation(); onToggle() }}
            className='text-primary focus-visible:ring-ring inline-flex items-center gap-1 rounded-sm font-medium focus-visible:ring-2 focus-visible:outline-none'>
            <ChevronRight className={cn('size-4 transition-transform duration-150', open && 'rotate-90')} />
            {o.code}
          </button>
        </td>
        <td>{formatDocDateTime(o.soldAt)}</td>
        <td>{o.branchName}</td>
        <td className='text-end font-medium tabular-nums'>{money(o.total)}</td>
        <td><Badge variant='outline' className={cn(SALES_ORDER_STATUS_CLASS[o.status])}>{salesOrderStatusLabel(o.status)}</Badge></td>
      </tr>
      {open && (
        <tr>
          <td colSpan={5} className='bg-muted/20 p-0'><OrderExpanded customerId={customerId} order={o} /></td>
        </tr>
      )}
    </>
  )
}

/** Modal "Lịch sử mua hàng" của khách đang chọn ở POS: bảng hoá đơn, bấm dòng để xem thuốc và bệnh sử khai lúc mua. */
export function CustomerPurchaseHistoryDialog({ customerId, customerName, open, onOpenChange }: {
  customerId: string
  customerName: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='flex h-160 max-h-[90vh] flex-col sm:max-w-4xl'>
        <DialogHeader>
          <DialogTitle className='text-xl'>Lịch sử mua hàng - {customerName}</DialogTitle>
          <DialogDescription className='sr-only'>Danh sách hoá đơn, chi tiết đơn và bệnh sử đã khai</DialogDescription>
        </DialogHeader>
        {/* Chỉ dựng khi mở: không gọi API khi chưa ai bấm xem. */}
        {open && <HistoryBody customerId={customerId} />}
      </DialogContent>
    </Dialog>
  )
}
