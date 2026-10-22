import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { PaymentMethod, SalesOrderDetail } from '@/api/contract'
import { useCompleteSalesOrder, wasAlreadyPaid } from '@/api/hooks/use-sales-orders'
import { getApiError } from '@/lib/get-api-error'
import { formatMoney } from '@/lib/format-display'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { BePayFields } from '@/features/pos/components/be-pay-fields'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  order: SalesOrderDetail
}

/** BE: đơn PENDING thu tiền ở Hoá đơn bán — chọn hình thức + mã giao dịch (R16). */
export function SalesOrderBePayDialog({ open, onOpenChange, order }: Props) {
  const complete = useCompleteSalesOrder()
  const qc = useQueryClient()
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [transactionCode, setTransactionCode] = useState('')

  const handleConfirm = async () => {
    try {
      const done = await complete.mutateAsync({
        id: order.id,
        paymentMethod: method,
        transactionCode: method === 'transfer' ? transactionCode.trim() || undefined : undefined,
      })
      toast.success(wasAlreadyPaid(done) ? `Đơn ${order.code} đã được thu` : `Đã thu tiền hoá đơn ${order.code}`)
      onOpenChange(false)
    } catch (error) {
      const err = getApiError(error)
      const message = err?.message ?? (error instanceof Error ? error.message : 'Đã có lỗi xảy ra!')
      // Đơn kê đơn thiếu thông tin đơn thuốc (BE 1800): không bổ sung được ở đây.
      if (err?.code === 'PRESCRIPTION_REQUIRED') {
        toast.error(`${message}. Hãy huỷ đơn và lập lại ở POS kèm đơn thuốc.`)
      } else {
        toast.error(message)
      }
      // 1701 (đơn đã tự huỷ sau 30 phút...): làm mới danh sách để thấy trạng thái thật.
      void qc.invalidateQueries({ queryKey: ['sales-orders'] })
      // Đơn đã hết hạn/bị huỷ: bấm lại vẫn 1701 → đóng hộp.
      if (err?.code === 'INVALID_DOCUMENT_STATE') onOpenChange(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !complete.isPending && onOpenChange(v)}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>Thu tiền hoá đơn {order.code}</DialogTitle>
          <DialogDescription>
            Tổng thanh toán {formatMoney(order.total)}. Sau khi thu, hàng đang giữ được xuất kho.
          </DialogDescription>
        </DialogHeader>
        <BePayFields
          method={method}
          onMethodChange={setMethod}
          transactionCode={transactionCode}
          onTransactionCodeChange={setTransactionCode}
          disabled={complete.isPending}
        />
        <DialogFooter>
          <Button variant='outline' disabled={complete.isPending} onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
          <Button disabled={complete.isPending} onClick={() => void handleConfirm()}>
            {complete.isPending ? 'Đang thu…' : 'Hoàn tất'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
