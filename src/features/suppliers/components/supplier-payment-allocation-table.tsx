import type { OpenReceipt } from '@/api/contract'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { cn } from '@/lib/utils'
import { MoneyInput } from './amount-input'
import { money } from './suppliers-columns'

/** Bảng "Phân bổ vào phiếu nhập" của dialog Thanh toán: mỗi phiếu còn nợ một ô Tiền trả. */
export function SupplierPaymentAllocationTable({ rows, amounts, onChange }: {
  rows: OpenReceipt[]
  amounts: Record<string, number | undefined>
  onChange: (receiptId: string, v?: number) => void
}) {
  if (rows.length === 0) {
    return <p className='text-muted-foreground rounded-md border py-8 text-center text-sm'>Không có phiếu nhập cần trả</p>
  }
  return (
    <div className='max-h-72 overflow-auto rounded-md border'>
      <table className='w-full text-sm'>
        <thead className='bg-muted/50 text-muted-foreground sticky top-0 text-xs'>
          <tr className='[&>th]:px-3 [&>th]:py-2 [&>th]:text-start [&>th]:font-semibold'>
            <th>Mã phiếu</th><th>Thời gian</th><th>Chi nhánh</th>
            <th className='!text-end'>Giá trị phiếu</th><th className='!text-end'>Đã trả trước</th>
            <th className='!text-end'>Còn cần trả</th><th className='w-36 !text-end'>Tiền trả</th><th className='!text-end'>Còn nợ</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const pay = amounts[r.id] ?? 0
            const over = pay > r.remaining
            return (
              <tr key={r.id} className='border-t [&>td]:px-3 [&>td]:py-1.5'>
                <td className='text-primary font-medium whitespace-nowrap'>{r.code}</td>
                <td>{formatDocDateTime(r.receiptDate)}</td>
                <td>{r.branchName}</td>
                <td className='text-end tabular-nums'>{money(r.totalAmount)}</td>
                <td className='text-end tabular-nums'>{money(r.paidAmount)}</td>
                <td className='text-end tabular-nums'>{money(r.remaining)}</td>
                <td>
                  <MoneyInput
                    className={cn('text-end', over && 'border-destructive')}
                    aria-label={`Tiền trả phiếu ${r.code}`}
                    aria-invalid={over}
                    placeholder='0'
                    value={amounts[r.id]}
                    onChange={(v) => onChange(r.id, v)}
                  />
                  {over && <p className='text-destructive mt-0.5 text-end text-xs'>Vượt số còn cần trả</p>}
                </td>
                <td className='text-end tabular-nums'>{money(Math.max(0, r.remaining - pay))}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
