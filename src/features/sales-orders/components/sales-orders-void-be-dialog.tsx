import { useState } from 'react'
import { toast } from 'sonner'
import type { SalesOrderDetail } from '@/api/contract'
import type { BeRefundMethod } from '@/api/hooks/orders-be-api'
import { useVoidSalesOrder } from '@/api/hooks/use-sales-orders'
import { formatMoney } from '@/lib/format-display'
import { getApiError } from '@/lib/get-api-error'
import { MoneyInput } from '@/components/amount-input'
import { ReasonField } from '@/components/reason-field'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const REFUND_METHODS: { value: BeRefundMethod; label: string }[] = [
  { value: 'cash', label: 'Tiền mặt' },
  { value: 'transfer', label: 'Chuyển khoản' },
  { value: 'card', label: 'Thẻ' },
]

/** Lỗi nhập liệu của phần hoàn tiền (khớp kiểm tra BE 1002), null = hợp lệ. */
export function refundIssue(amount: number | undefined, total: number): string | null {
  if (total <= 0) return null
  if (!amount || amount <= 0) return 'Nhập số tiền đã hoàn (lớn hơn 0)'
  if (amount > total) return `Số tiền hoàn không được vượt tổng đơn ${formatMoney(total)}`
  return null
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  order: SalesOrderDetail
}

/**
 * Chế độ BE — huỷ hoá đơn ĐÃ THU (lỗi bảo mật #1, 2026-11-05): khai lý do (bắt buộc), số tiền đã hoàn cho khách
 * (mặc định = tổng đơn, cho sửa nếu hoàn thiếu) và hình thức hoàn. Đơn 0đ không có tiền để hoàn → ẩn hai ô tiền.
 * Hàng luôn về đủ đúng lô đã bán; hoàn thiếu được BE ghi nhật ký mức nghiêm trọng cao để quản lý soát.
 */
export function SalesOrdersVoidBeDialog({ open, onOpenChange, order }: Props) {
  const voidOrder = useVoidSalesOrder()
  const total = Math.round(order.total)
  const hasMoney = total > 0
  const defaultMethod: BeRefundMethod = order.paymentMethod === 'wallet' ? 'cash' : order.paymentMethod
  const [reason, setReason] = useState('')
  const [amount, setAmount] = useState<number | undefined>(total)
  const [method, setMethod] = useState<BeRefundMethod>(defaultMethod)
  const [submitted, setSubmitted] = useState(false)

  const reset = () => {
    setReason('')
    setAmount(total)
    setMethod(defaultMethod)
    setSubmitted(false)
  }
  const close = (v: boolean) => {
    if (voidOrder.isPending) return
    if (!v) reset()
    onOpenChange(v)
  }

  const moneyIssue = refundIssue(amount, total)
  const submit = async () => {
    setSubmitted(true)
    if (!reason.trim() || moneyIssue) return
    try {
      await voidOrder.mutateAsync({
        id: order.id,
        reason,
        ...(hasMoney ? { refundAmount: amount, refundMethod: method } : {}),
      })
      toast.success(`Đã huỷ hoá đơn ${order.code}, hàng đã trả về đúng lô`)
      close(false)
    } catch (error) {
      toast.error(getApiError(error)?.message ?? (error instanceof Error ? error.message : 'Đã có lỗi xảy ra!'))
    }
  }

  const partial = hasMoney && !moneyIssue && amount! < total

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader className='text-start'>
          <DialogTitle>Huỷ hoá đơn {order.code}?</DialogTitle>
          <DialogDescription>
            Toàn bộ hàng trả về đúng lô đã xuất.
            {hasMoney ? ' Khai số tiền đã hoàn lại cho khách.' : ' Hoá đơn 0đ nên không có tiền hoàn.'}
          </DialogDescription>
        </DialogHeader>

        {hasMoney && (
          <div className='grid grid-cols-2 gap-3'>
            <div className='space-y-1.5'>
              <Label>Số tiền đã hoàn *</Label>
              <MoneyInput
                className='h-9'
                aria-label='Số tiền đã hoàn'
                aria-invalid={submitted && !!moneyIssue}
                value={amount}
                onChange={setAmount}
                disabled={voidOrder.isPending}
              />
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
            <p className='text-muted-foreground col-span-2 text-xs'>Tổng hoá đơn: {formatMoney(total)}</p>
            {submitted && moneyIssue && <p className='text-destructive col-span-2 text-sm'>{moneyIssue}</p>}
            {partial && (
              <p className='col-span-2 text-sm text-amber-600'>
                Hoàn thiếu {formatMoney(total - amount!)} so với tổng đơn — thao tác được ghi nhật ký để quản lý kiểm tra.
              </p>
            )}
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
