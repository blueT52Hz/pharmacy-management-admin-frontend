import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { isRealDomain } from '@/api/real-domains'
import { PAYMENT_METHOD_LABELS, paymentMethodSchema, type PaymentMethod, type SalePayment, BE_PAYMENT_METHODS } from '@/api/contract'
import { useCartStore } from '@/stores/cart-store'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { POS_THEME } from '../lib/pos-theme'
import { posMoney } from '../lib/pos-format'
import { PosMoneyInput } from './pos-money-input'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  total: number
  /** Tiền khách đưa hiện tại — dùng làm dòng đầu khi chưa chia phương thức. */
  paid: number
}

/** Hộp "Thanh toán nhiều phương thức" (nút ⋮ cạnh các phương thức) như KiotViet. */
export function PosMultiPaymentDialog({ open, onOpenChange, total, paid }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Mount lại mỗi lần mở để nạp đúng các khoản đang có. */}
      {open && <Body total={total} paid={paid} onClose={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function Body({ total, paid, onClose }: { total: number; paid: number; onClose: () => void }) {
  // Chạy BE thật: ẩn "Ví" (BE chỉ nhận tiền mặt / chuyển khoản / thẻ).
  const methods = isRealDomain('sales-order') ? BE_PAYMENT_METHODS : paymentMethodSchema.options
  const payments = useCartStore((s) => s.payments)
  const method = useCartStore((s) => s.paymentMethod)
  const patch = useCartStore((s) => s.patch)
  const [rows, setRows] = useState<SalePayment[]>(() => payments ?? (paid > 0 ? [{ method, amount: paid }] : []))
  const [amount, setAmount] = useState(0)
  const sum = rows.reduce((t, r) => t + r.amount, 0)
  const remaining = Math.max(0, total - sum)

  const add = (m: PaymentMethod) => {
    const value = amount || remaining
    if (value <= 0) return
    setRows((rs) => [...rs, { method: m, amount: value }])
    setAmount(0)
  }
  const done = () => {
    const valid = rows.filter((r) => r.amount > 0)
    // Một khoản duy nhất = thanh toán thường: ghi lại vào radio + ô khách thanh toán.
    if (valid.length <= 1) {
      patch({ payments: undefined, paymentMethod: valid[0]?.method ?? method, customerPaid: valid[0]?.amount ?? 0 })
    } else patch({ payments: valid, customerPaid: undefined })
    onClose()
  }

  return (
    <DialogContent className='sm:max-w-2xl' style={POS_THEME}>
      <DialogHeader>
        <DialogTitle>Thanh toán nhiều phương thức</DialogTitle>
        <DialogDescription className='sr-only'>Chia tiền khách trả cho nhiều phương thức</DialogDescription>
      </DialogHeader>
      <div className='flex items-center justify-between text-sm font-semibold'>
        Số tiền
        {/* Trống = số còn lại (add() dùng `amount || remaining`) → hiện số đó mờ. */}
        <PosMoneyInput autoFocus aria-label='Số tiền' className='w-40 text-lg' value={amount} onValueChange={setAmount}
          placeholder={posMoney(remaining)} />
      </div>
      <div className='bg-muted/60 rounded-md p-3'>
        <button type='button' onClick={() => setAmount(remaining)} className='bg-background rounded-full border px-6 py-1.5 text-sm'>
          {posMoney(remaining)}
        </button>
      </div>
      <div className='grid grid-cols-4 gap-2'>
        {methods.map((m) => (
          <Button key={m} type='button' variant='outline' className='rounded-full' onClick={() => add(m)}>
            {PAYMENT_METHOD_LABELS[m]}
          </Button>
        ))}
      </div>
      <div className='flex justify-between border-b border-dashed pb-3 text-sm font-semibold'>
        Khách cần trả <span className='text-primary text-lg'>{posMoney(total)}</span>
      </div>
      {rows.map((r, i) => (
        <div key={i} className='flex items-center gap-3 border-b border-dashed pb-3 text-sm'>
          <button type='button' aria-label='Xoá khoản' onClick={() => setRows((rs) => rs.filter((_, k) => k !== i))}>
            <Trash2 className='size-4' />
          </button>
          <Select value={r.method} onValueChange={(v) => setRows((rs) => rs.map((x, k) => (k === i ? { ...x, method: v as PaymentMethod } : x)))}>
            <SelectTrigger size='sm' className='w-40 border-0 shadow-none'><SelectValue /></SelectTrigger>
            <SelectContent>
              {methods.map((m) => <SelectItem key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</SelectItem>)}
            </SelectContent>
          </Select>
          <PosMoneyInput aria-label='Số tiền khoản' className='ms-auto w-36' value={r.amount}
            onValueChange={(v) => setRows((rs) => rs.map((x, k) => (k === i ? { ...x, amount: v } : x)))} />
        </div>
      ))}
      <div className='flex justify-between text-sm font-semibold'>
        Khách thanh toán <span className='text-lg'>{posMoney(sum)}</span>
      </div>
      <DialogFooter>
        <Button variant='outline' className='text-primary border-primary w-28' onClick={onClose}>Huỷ</Button>
        <Button className='w-28' onClick={done}>Xong</Button>
      </DialogFooter>
    </DialogContent>
  )
}
