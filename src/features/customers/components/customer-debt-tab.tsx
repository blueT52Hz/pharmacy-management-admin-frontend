import { useState } from 'react'
import { useCustomerDebtLedger } from '@/api/hooks/use-customers'
import { money } from '@/lib/format-money'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

const KIND_LABELS = { order: 'Bán hàng', payment: 'Thanh toán', adjustment: 'Điều chỉnh' } as const

/**
 * Tab "Nợ cần thu từ khách": sổ nợ Mã phiếu · Thời gian · Loại · Giá trị · Dư nợ.
 * Khối 1 chưa có công nợ KH nên luôn rỗng; nút Thanh toán / Điều chỉnh để khối 2.
 */
export function CustomerDebtTab({ customerId }: { customerId: string }) {
  const [page, setPage] = useState(1)
  const { data, isLoading, isError, refetch } = useCustomerDebtLedger(customerId, page)
  if (isError && !data)
    return (
      <div className='py-8 text-center text-sm'>
        <p className='text-destructive'>Không tải được công nợ khách hàng</p>
        <Button variant='link' size='sm' onClick={() => refetch()}>Thử lại</Button>
      </div>
    )
  if (isLoading || !data) return <Skeleton className='h-32' />
  if (data.total === 0) return <p className='text-muted-foreground py-8 text-center text-sm'>Chưa có giao dịch công nợ</p>
  const last = Math.ceil(data.total / data.pageSize)

  return (
    <div className='space-y-2'>
      <div className='bg-background overflow-auto rounded-md border'>
        <table className='w-full text-sm'>
          <thead className='bg-muted/50 text-muted-foreground text-xs'>
            <tr className='[&>th]:px-3 [&>th]:py-2 [&>th]:text-start [&>th]:font-semibold'>
              <th>Mã phiếu</th><th>Thời gian</th><th>Loại</th>
              <th className='!text-end'>Giá trị</th><th className='!text-end'>Dư nợ khách hàng</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((r) => (
              <tr key={`${r.kind}-${r.id}`} className='border-t [&>td]:px-3 [&>td]:py-1.5'>
                <td className='text-primary font-medium'>{r.code}</td>
                <td>{formatDocDateTime(r.at)}</td>
                <td>{KIND_LABELS[r.kind]}</td>
                <td className='text-end tabular-nums'>{money(r.amount)}</td>
                <td className='text-end tabular-nums'>{money(r.balanceAfter)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className='flex items-center gap-2 text-sm'>
        <Button variant='outline' size='sm' disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</Button>
        <Button variant='outline' size='sm' disabled={page >= last} onClick={() => setPage(page + 1)}>Sau</Button>
      </div>
    </div>
  )
}
