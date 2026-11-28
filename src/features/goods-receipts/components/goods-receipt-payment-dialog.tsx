import { useState } from 'react'
import { toast } from 'sonner'
import { useUpdateGoodsReceiptPayment } from '@/api/hooks/use-goods-receipts'
import { getApiError } from '@/lib/get-api-error'
import { MoneyInput } from '@/components/amount-input'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'

const money = (n: number) => Math.round(n).toLocaleString('vi-VN')

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  receipt: { id: string; code: string; totalAmount: number; paidAmount: number; returnedAmount?: number }
}

/**
 * Chế độ BE: đặt TỔNG số đã trả NCC của một phiếu đã nhập (`PATCH /goods-receipt/:id/payment`, R24).
 * Không phải số trả thêm — BE ghi đè `paidAmount`, 0..nợ thật (Cần trả − trả hàng NCC đã bù).
 */
export function GoodsReceiptPaymentDialog({ open, onOpenChange, receipt }: Props) {
  const update = useUpdateGoodsReceiptPayment()
  // Nợ thật = Cần trả − tiền trả hàng NCC đã bù vào phiếu (BE chặn trả vượt số này). Điền sẵn nợ thật; xoá trắng = 0.
  const returned = Math.max(Math.round(receipt.returnedAmount ?? 0), 0)
  const total = Math.max(Math.round(receipt.totalAmount - returned), 0)
  const [paid, setPaid] = useState<number>(total)
  // Nợ thật đã được trả đủ (vd phiếu trả hàng xác nhận sau khi đã trả hết): không còn gì để lập thêm.
  const settled = receipt.paidAmount >= total
  const valid = !settled && Number.isInteger(paid) && paid >= 0 && paid <= total

  const submit = async () => {
    try {
      await update.mutateAsync({ id: receipt.id, paidAmount: paid })
      toast.success(`Đã cập nhật thanh toán phiếu ${receipt.code}`)
      onOpenChange(false)
    } catch (e) {
      toast.error(getApiError(e)?.message ?? (e instanceof Error ? e.message : 'Cập nhật thanh toán thất bại'))
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !update.isPending && onOpenChange(v)}>
      <DialogContent className='sm:max-w-sm'>
        <DialogHeader>
          <DialogTitle>Cập nhật thanh toán {receipt.code}</DialogTitle>
          <DialogDescription>Cần trả NCC: {money(receipt.totalAmount)}. Nhập TỔNG số tiền đã trả (không phải số trả thêm). Tăng số tiền sẽ tự lập phiếu chi tiền mặt cho phần chênh.</DialogDescription>
        </DialogHeader>
        <div className='space-y-1.5'>
          {returned > 0 && (
            <p className='text-muted-foreground text-xs'>
              Trả hàng NCC: {money(returned)} · Nợ thật: {money(total)}
            </p>
          )}
          <Label htmlFor='gr-paid-total'>Tổng đã trả NCC</Label>
          <MoneyInput id='gr-paid-total' clearable emptyValue={0} className='h-9' value={paid} onChange={(v) => setPaid(v ?? 0)} />
          <p className={valid ? 'text-muted-foreground text-xs' : 'text-destructive text-xs'}>
            {valid || settled ? `Còn nợ: ${money(Math.max(total - paid, 0))}` : `Nhập số nguyên từ 0 đến ${money(total)}`}
          </p>
          {settled && (
            <p className='text-xs text-emerald-700 dark:text-emerald-400'>
              {returned > 0 ? 'Đã trả đủ (đã trừ trả hàng)' : 'Đã trả đủ'}
            </p>
          )}
          {valid && paid < receipt.paidAmount && (
            <p className='text-xs text-amber-700 dark:text-amber-400'>
              Không thể giảm số đã trả ở đây — hãy huỷ phiếu chi tương ứng ở tab Lịch sử thanh toán / Công nợ NCC.
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant='outline' disabled={update.isPending} onClick={() => onOpenChange(false)}>Huỷ</Button>
          <Button disabled={!valid || update.isPending} onClick={() => void submit()}>{update.isPending ? 'Đang lưu…' : 'Lưu'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
