import { useState } from 'react'
import { toast } from 'sonner'
import type { SalesOrderDetail } from '@/api/contract'
import type { BeRefundMethod } from '@/api/hooks/orders-be-api'
import { useVoidSalesOrder } from '@/api/hooks/use-sales-orders'
import { formatMoney } from '@/lib/format-display'
import { ReasonField } from '@/components/reason-field'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { voidErrorMessage } from '../void-eligibility'

const REFUND_METHODS: { value: BeRefundMethod; label: string }[] = [
  { value: 'cash', label: 'Tiền mặt' },
  { value: 'transfer', label: 'Chuyển khoản' },
  { value: 'card', label: 'Thẻ' },
]

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  order: SalesOrderDetail
}

/**
 * Chế độ BE — huỷ hoá đơn ĐÃ THU (lỗi bảo mật #1, 2026-11-05): khai lý do (bắt buộc) và hình thức hoàn.
 * Hàng luôn về đủ đúng lô đã bán nên tiền cũng phải hoàn ĐỦ tổng đơn — không cho hoàn thiếu (B2, 20/11/2026).
 * Đơn 0đ không có tiền để hoàn → ẩn phần tiền.
 */
export function SalesOrdersVoidBeDialog({ open, onOpenChange, order }: Props) {
  const voidOrder = useVoidSalesOrder()
  const total = Math.round(order.total)
  const hasMoney = total > 0
  const defaultMethod: BeRefundMethod = order.paymentMethod === 'wallet' ? 'cash' : order.paymentMethod
  const [reason, setReason] = useState('')
  const [method, setMethod] = useState<BeRefundMethod>(defaultMethod)
  const [submitted, setSubmitted] = useState(false)

  const reset = () => {
    setReason('')
    setMethod(defaultMethod)
    setSubmitted(false)
  }
  const close = (v: boolean) => {
    if (voidOrder.isPending) return
    if (!v) reset()
    onOpenChange(v)
  }

  const submit = async () => {
    setSubmitted(true)
    if (!reason.trim()) return
    try {
      await voidOrder.mutateAsync({
        id: order.id,
        reason,
        ...(hasMoney ? { refundAmount: total, refundMethod: method } : {}),
      })
      toast.success(`Đã huỷ hoá đơn ${order.code}, hàng đã trả về đúng lô`)
      close(false)
    } catch (error) {
      toast.error(voidErrorMessage(error))
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader className='text-start'>
          <DialogTitle>Huỷ hoá đơn {order.code}?</DialogTitle>
          <DialogDescription>
            Toàn bộ hàng trả về đúng lô đã xuất.
            {hasMoney ? ' Hoàn lại đủ tổng hoá đơn cho khách.' : ' Hoá đơn 0đ nên không có tiền hoàn.'}
          </DialogDescription>
        </DialogHeader>

        {hasMoney && (
          <div className='grid grid-cols-2 gap-3'>
            <div className='space-y-1.5'>
              <Label>Số tiền hoàn</Label>
              <p className='flex h-9 items-center font-medium tabular-nums' aria-label='Số tiền hoàn'>
                {formatMoney(total)}
              </p>
            </div>
            <div className='space-y-1.5'>
              <Label>Hình thức hoàn *</Label>
              <Select value={method} onValueChange={(v) => setMethod(v as BeRefundMethod)} disabled={voidOrder.isPending}>
                <SelectTrigger className='w-full' aria-label='Hình thức hoàn'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REFUND_METHODS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className='text-muted-foreground col-span-2 text-xs'>Bằng tổng hoá đơn - không hoàn thiếu.</p>
          </div>
        )}

        <ReasonField required value={reason} onChange={setReason} invalid={submitted && !reason.trim()}
          placeholder='Ví dụ: khách trả lại hàng' disabled={voidOrder.isPending} />

        <DialogFooter className='gap-2'>
          <Button variant='outline' onClick={() => close(false)} disabled={voidOrder.isPending}>
            Đóng
          </Button>
          <Button variant='destructive' onClick={submit} disabled={voidOrder.isPending}>
            Huỷ hoá đơn
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
