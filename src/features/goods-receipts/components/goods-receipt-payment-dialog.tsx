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
  receipt: { id: string; code: string; totalAmount: number; paidAmount: number }
}

/**
 * Chế độ BE: đặt TỔNG số đã trả NCC của một phiếu đã nhập (`PATCH /goods-receipt/:id/payment`, R24).
 * Không phải số trả thêm — BE ghi đè `paidAmount`, 0..Cần trả.
 */
export function GoodsReceiptPaymentDialog({ open, onOpenChange, receipt }: Props) {
  const update = useUpdateGoodsReceiptPayment()
  // Điền sẵn Cần trả (= trả hết, còn nợ 0); xoá trắng = 0. Số gửi đi chính là số đang hiển thị.
  // Chi tiết phiếu của BE chưa trả "tiền trả hàng gắn phiếu" nên không tự trừ được — xem cảnh báo bên dưới.
  const total = Math.round(receipt.totalAmount)
  const [paid, setPaid] = useState<number>(total)
  const valid = Number.isInteger(paid) && paid >= 0 && paid <= total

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
          <Label htmlFor='gr-paid-total'>Tổng đã trả NCC</Label>
          <MoneyInput id='gr-paid-total' clearable emptyValue={0} className='h-9' value={paid} onChange={(v) => setPaid(v ?? 0)} />
          <p className={valid ? 'text-muted-foreground text-xs' : 'text-destructive text-xs'}>
            {valid ? `Còn nợ: ${money(total - paid)}` : `Nhập số nguyên từ 0 đến ${money(total)}`}
          </p>
          <p className='text-xs text-amber-700 dark:text-amber-400'>
            Nếu phiếu này có phiếu trả hàng NCC gắn với nó, khoản nợ thật thấp hơn Cần trả (đã trừ tiền trả hàng) — kiểm tra Công nợ NCC
            và nhập đúng số cần trả; trả vượt nợ sẽ bị từ chối hoặc lập phiếu chi dư.
          </p>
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
