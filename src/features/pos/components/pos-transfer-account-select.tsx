import { useCartStore } from '@/stores/cart-store'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useSelectedPaymentAccount } from '../lib/use-selected-payment-account'

/** Chọn tài khoản nhận chuyển khoản (danh sách cấu hình ở Cài đặt > Thanh toán). */
export function PosTransferAccountSelect({ disabled }: { disabled?: boolean }) {
  const { accounts, selected, isLoading, isError, refetch } = useSelectedPaymentAccount()
  const patch = useCartStore((s) => s.patch)

  if (isError) {
    return (
      <div className='flex items-center justify-between gap-2 text-destructive'>
        <span>Không tải được tài khoản nhận tiền</span>
        <Button type='button' variant='outline' size='sm' onClick={() => void refetch()}>Thử lại</Button>
      </div>
    )
  }
  if (isLoading) return <p className='text-muted-foreground'>Đang tải tài khoản nhận tiền...</p>
  if (!selected) {
    return <p className='text-muted-foreground'>Chưa có tài khoản nhận tiền - cấu hình ở Cài đặt &gt; Thanh toán.</p>
  }

  return (
    <Select value={selected.id} disabled={disabled} onValueChange={(paymentAccountId) => patch({ paymentAccountId })}>
      <SelectTrigger aria-label='Tài khoản nhận tiền' className='w-full'><SelectValue /></SelectTrigger>
      <SelectContent>
        {accounts.map((a) => (
          <SelectItem key={a.id} value={a.id}>
            {a.bankName} - {a.accountNumber} - {a.accountHolder}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
