import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { FileDown } from 'lucide-react'
import { toast } from 'sonner'
import { SALES_ORDER_STATUS_LABELS } from '@/api/contract'
import { fetchCustomerOrdersAll, useCustomerOrders } from '@/api/hooks/use-customers'
import { downloadCsv } from '@/lib/download-csv'
import { money } from '@/lib/format-money'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

/** Tab "Lịch sử bán hàng": hoá đơn của KH (trừ nháp) ở mọi chi nhánh user xem được; bấm mã mở hoá đơn. */
export function CustomerOrdersTab({ customerId, customerCode, viewBranch }: {
  customerId: string
  customerCode: string
  /** `branchId` trên URL danh sách: chi nhánh đang xem ('all' = toàn chuỗi). */
  viewBranch?: string
}) {
  const [page, setPage] = useState(1)
  const { data, isLoading, isError, refetch } = useCustomerOrders(customerId, page, viewBranch)
  const exportFile = async () => {
    try {
      const rows = await fetchCustomerOrdersAll(customerId, viewBranch)
      downloadCsv(
        `LichSuBanHang_${customerCode}`,
        ['Mã hoá đơn', 'Thời gian', 'Chi nhánh', 'Người bán', 'Tổng cộng', 'Trạng thái'],
        rows.map((o) => [
          o.code, formatDocDateTime(o.soldAt), o.branchName, o.createdByName, Math.round(o.total), SALES_ORDER_STATUS_LABELS[o.status],
        ])
      )
    } catch {
      toast.error('Không xuất được file lịch sử bán hàng')
    }
  }
  if (isError && !data)
    return (
      <div className='py-8 text-center text-sm'>
        <p className='text-destructive'>Không tải được lịch sử bán hàng</p>
        <Button variant='link' size='sm' onClick={() => refetch()}>Thử lại</Button>
      </div>
    )
  if (isLoading || !data) return <Skeleton className='h-32' />
  if (data.total === 0) return <p className='text-muted-foreground py-8 text-center text-sm'>Chưa có hoá đơn</p>
  const last = Math.ceil(data.total / data.pageSize)
  const start = (page - 1) * data.pageSize + 1

  return (
    <div className='space-y-2'>
      <div className='bg-background overflow-auto rounded-md border'>
        <table className='w-full text-sm'>
          <thead className='bg-muted/50 text-muted-foreground text-xs'>
            <tr className='[&>th]:px-3 [&>th]:py-2 [&>th]:text-start [&>th]:font-semibold'>
              <th>Mã hoá đơn</th><th>Thời gian</th><th>Chi nhánh</th><th>Người bán</th>
              <th className='!text-end'>Tổng cộng</th><th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((o) => (
              <tr key={o.id} className='border-t [&>td]:px-3 [&>td]:py-1.5'>
                <td>
                  <Link to='/sales-orders' search={{ view: o.id }} className='text-primary font-medium hover:underline'>{o.code}</Link>
                </td>
                <td>{formatDocDateTime(o.soldAt)}</td>
                <td>{o.branchName}</td>
                <td>{o.createdByName || '-'}</td>
                <td className='text-end tabular-nums'>{money(o.total)}</td>
                <td><Badge variant='outline'>{SALES_ORDER_STATUS_LABELS[o.status]}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className='flex flex-wrap items-center justify-between gap-2 text-sm'>
        <div className='flex items-center gap-2'>
          <Button variant='outline' size='sm' disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</Button>
          <Button variant='outline' size='sm' disabled={page >= last} onClick={() => setPage(page + 1)}>Sau</Button>
          <span className='text-muted-foreground'>{start} - {start + data.items.length - 1} trong {data.total} hoá đơn</span>
        </div>
        <Button variant='outline' size='sm' onClick={exportFile}><FileDown className='size-4' /> Xuất file</Button>
      </div>
    </div>
  )
}
