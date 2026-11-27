import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { MoneyInput } from '@/features/suppliers/components/amount-input'
import { money } from '../components/purchase-returns-columns'
import type { PurchaseReturnEditor } from './use-purchase-return-editor'

/** "Các khoản chi phí nhập hàng hoàn lại" (KiotViet): Mã | Tên | Đã tính khi nhập | Chi trên phiếu trả. */
export function PurchaseReturnRefundDialog({ editor, open, onOpenChange }: {
  editor: PurchaseReturnEditor
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  // Kẹp trong [0, còn hoàn được] — server cũng chặn REFUND_EXPENSE_INVALID.
  const set = (id: string, v: number, cap: number) =>
    editor.setHeader({ refundOverrides: { ...editor.header.refundOverrides, [id]: Math.min(Math.max(0, v), cap) } })
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader><DialogTitle>Các khoản chi phí nhập hàng hoàn lại</DialogTitle></DialogHeader>
        <table className='w-full text-sm'>
          <thead className='bg-muted/50 text-muted-foreground text-xs'>
            <tr className='[&>th]:px-3 [&>th]:py-2 [&>th]:font-semibold'>
              <th className='text-start'>Mã chi phí</th><th className='text-start'>Tên chi phí</th>
              <th className='text-end'>Đã tính khi nhập</th><th className='text-end'>Chi trên phiếu trả</th>
            </tr>
          </thead>
          <tbody>
            {editor.refundRows.length === 0 && (
              <tr><td colSpan={4} className='text-muted-foreground px-3 py-6 text-center'>Phiếu nhập gốc không có chi phí được hoàn lại</td></tr>
            )}
            {editor.refundRows.map((e) => (
              <tr key={e.expenseTypeId} className='border-t [&>td]:px-3 [&>td]:py-1.5'>
                <td>{e.code}</td>
                <td>{e.name}</td>
                <td className='text-end tabular-nums'>{money(e.receivedAmount)}</td>
                <td className='text-end'>
                  <MoneyInput className='ms-auto h-8 w-32 text-end' aria-label={`Chi trên phiếu trả ${e.name}`} emptyValue={0} value={e.amount}
                    onChange={(v) => set(e.expenseTypeId, v ?? 0, e.remaining)} />
                  {e.remaining < e.receivedAmount && <p className='text-muted-foreground text-xs'>Còn hoàn được {money(e.remaining)}</p>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </DialogContent>
    </Dialog>
  )
}
