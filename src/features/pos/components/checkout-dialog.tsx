import { useState } from 'react'
import { PAYMENT_METHOD_LABELS } from '@/api/contract'
import { formatMoney } from '@/lib/format-display'
import { useCartStore } from '@/stores/cart-store'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { PosCheckout } from '../lib/use-checkout'
import type { PosSale } from '../lib/use-pos-sale'
import { CheckoutFailureAlert } from './checkout-failure-alert'
import { PrescriptionWarning } from './prescription-warning'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  sale: PosSale
  checkout: PosCheckout
}

/**
 * Chỉ mở khi giỏ có thuốc kê đơn / kiểm soát: dược sĩ phải xác nhận trước khi trừ
 * kho. Giỏ thường thì THANH TOÁN trả tiền luôn như KiotViet, không qua hộp này.
 * Chế độ BE: không có checkbox xác nhận — mã đơn + bác sĩ đã bắt nhập ở "Bán thuốc theo đơn",
 * BE kiểm lại đơn thuốc và SĐT khách ở server.
 */
export function CheckoutDialog({ open, onOpenChange, sale, checkout }: Props) {
  const paymentMethod = useCartStore((s) => s.paymentMethod)
  const { compliance, beMode } = sale
  const [rxConfirmed, setRxConfirmed] = useState(false)
  const [controlledConfirmed, setControlledConfirmed] = useState(false)

  const rxOnly = compliance.rxDrugs.filter((d) => !d.isControlled)
  const hasControlled = compliance.controlledDrugs.length > 0
  const customerOk = !!compliance.customer && compliance.customerHasPhone
  const confirmationsOk = beMode
    ? !hasControlled || customerOk
    : (rxOnly.length === 0 || rxConfirmed) && (!hasControlled || (controlledConfirmed && customerOk))

  const close = (next: boolean) => {
    // Đang gửi thì không cho đóng: bước 2 chưa xong mà đóng là mất dấu kết quả.
    if (checkout.busy) return
    if (!next) {
      checkout.clearFailure()
      setRxConfirmed(false)
      setControlledConfirmed(false)
    }
    onOpenChange(next)
  }

  const confirm = async () => {
    if (await checkout.pay({ paidAmount: sale.paid, discount: sale.discount })) {
      setRxConfirmed(false)
      setControlledConfirmed(false)
      onOpenChange(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className='max-h-[90vh] max-w-lg overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>Xác nhận bán thuốc theo đơn</DialogTitle>
          <DialogDescription>
            Kiểm tra lại trước khi trừ kho. Hoá đơn đã hoàn tất chỉ huỷ được, không sửa.
          </DialogDescription>
        </DialogHeader>

        <dl className='space-y-1 text-sm'>
          <Row label='Số mặt hàng' value={String(sale.lines.length)} />
          <Row label='Khách hàng' value={compliance.customer?.name ?? 'Khách lẻ'} />
          <Row label='Thanh toán' value={PAYMENT_METHOD_LABELS[paymentMethod]} />
          <Row label='Giảm giá' value={formatMoney(sale.discount)} />
          <div className='flex justify-between border-t pt-2 text-base font-bold'>
            <dt>Khách cần trả</dt>
            <dd>{formatMoney(sale.total)}</dd>
          </div>
        </dl>

        <PrescriptionWarning
          beMode={beMode}
          rxDrugs={compliance.rxDrugs}
          controlledDrugs={compliance.controlledDrugs}
          customer={compliance.customer}
          rxConfirmed={rxConfirmed}
          onRxConfirmedChange={setRxConfirmed}
          controlledConfirmed={controlledConfirmed}
          onControlledConfirmedChange={setControlledConfirmed}
          disabled={checkout.busy}
        />

        <CheckoutFailureAlert checkout={checkout} discount={sale.discount} />

        <DialogFooter>
          <Button variant='outline' disabled={checkout.busy} onClick={() => close(false)}>
            Quay lại
          </Button>
          <Button disabled={checkout.busy || !confirmationsOk} onClick={confirm}>
            {checkout.busy ? 'Đang xử lý...' : 'Xác nhận bán'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className='flex justify-between'>
      <dt className='text-muted-foreground'>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}
