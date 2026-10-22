import { SUPPLIER_PAYMENT_METHOD_LABELS } from '@/api/contract'
import { useGoodsReceiptPayments } from '@/api/hooks/use-goods-receipts'
import { isRealDomain } from '@/api/real-domains'
import { BeMissingNote } from '@/components/be-missing'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'

const money = (n: number) => Math.round(n).toLocaleString('vi-VN')

/** Tab "Lịch sử thanh toán": phiếu thanh toán NCC đã phân bổ vào phiếu nhập này. */
export function GoodsReceiptPaymentsTab({ id, paidAmount }: { id: string; paidAmount?: number }) {
  const { data = [], isLoading } = useGoodsReceiptPayments(id, true)
  // Chế độ BE: không có chứng từ thanh toán từng lần (R12) — chỉ có số đã trả luỹ kế.
  if (isRealDomain('goods-receipt'))
    return (
      <div className='space-y-1 py-4 text-center text-sm'>
        <p>Đã trả NCC (luỹ kế): <span className='font-semibold tabular-nums'>{money(paidAmount ?? 0)}</span></p>
        <p className='text-muted-foreground text-xs'>Lịch sử từng lần thanh toán</p>
        <BeMissingNote />
      </div>
    )
  if (isLoading) return <Skeleton className='h-24' />
  if (data.length === 0) return <p className='text-muted-foreground py-6 text-center text-sm'>Chưa có thanh toán nào cho phiếu này</p>
  return (
    <div className='bg-background overflow-auto rounded-md border'>
      <table className='w-full text-sm'>
        <thead className='bg-muted/50 text-muted-foreground text-xs'>
          <tr className='[&>th]:px-3 [&>th]:py-2 [&>th]:font-semibold'>
            <th className='text-start'>Mã phiếu</th><th className='text-start'>Thời gian</th><th className='text-start'>Người tạo</th>
            <th className='text-start'>Phương thức</th><th className='text-start'>Trạng thái</th><th className='text-end'>Tiền chi</th>
          </tr>
        </thead>
        <tbody>
          {data.map((p) => (
            <tr key={p.id} className='border-t [&>td]:px-3 [&>td]:py-1.5'>
              <td className='text-primary'>{p.code}</td>
              <td>{formatDocDateTime(p.paidAt)}</td>
              <td>{p.createdByName}</td>
              <td>{SUPPLIER_PAYMENT_METHOD_LABELS[p.method]}</td>
              <td>{p.status === 'completed' ? 'Đã thanh toán' : <span className='text-destructive'>Đã hủy</span>}</td>
              <td className='text-end tabular-nums'>{money(p.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
