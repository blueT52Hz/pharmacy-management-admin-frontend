import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Check,
  Info,
  LoaderCircle,
  ClipboardPlus,
} from 'lucide-react'
import { PAYMENT_METHOD_LABELS } from '@/api/contract'
import { useCartStore } from '@/stores/cart-store'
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
 * Chế độ BE: không có checkbox xác nhận, thông tin đơn thuốc tuỳ chọn; BE kiểm SĐT khách với thuốc kiểm soát.
 */
export function CheckoutDialog({ open, onOpenChange, sale, checkout }: Props) {
  const paymentMethod = useCartStore((s) => s.paymentMethod)
  const { compliance, beMode } = sale
  const [rxConfirmed, setRxConfirmed] = useState(false)
  const [controlledConfirmed, setControlledConfirmed] = useState(false)
  const failureRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open && checkout.failure) {
      failureRef.current?.scrollIntoView({ block: 'nearest' })
    }
  }, [open, checkout.failure])

  const rxOnly = compliance.rxDrugs.filter((d) => !d.isControlled)
  const hasControlled = compliance.controlledDrugs.length > 0
  const customerOk = !!compliance.customer && compliance.customerHasPhone
  const confirmationsOk = beMode
    ? !hasControlled || customerOk
    : (rxOnly.length === 0 || rxConfirmed) &&
      (!hasControlled || (controlledConfirmed && customerOk))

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
    if (
      await checkout.pay({ paidAmount: sale.paid, discount: sale.discount })
    ) {
      setRxConfirmed(false)
      setControlledConfirmed(false)
      onOpenChange(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        showCloseButton={!checkout.busy}
        className='flex max-h-[calc(100dvh-1.5rem)] flex-col gap-0 overflow-hidden rounded-2xl p-0 shadow-xl sm:max-w-[700px] [&>[data-slot=dialog-close]]:-m-1 [&>[data-slot=dialog-close]]:rounded-lg [&>[data-slot=dialog-close]]:p-2 [&>[data-slot=dialog-close]]:hover:bg-muted sm:[&>[data-slot=dialog-close]]:end-6 sm:[&>[data-slot=dialog-close]]:top-6'
      >
        <DialogHeader className='mx-4 max-h-[30dvh] shrink-0 flex-row items-center gap-3 overflow-y-auto border-b py-4 pe-8 text-start sm:mx-6 sm:gap-4 sm:py-5'>
          <div className='hidden size-14 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary sm:grid'>
            <ClipboardPlus className='size-8' aria-hidden />
          </div>
          <div className='min-w-0'>
            <DialogTitle className='text-xl leading-tight font-bold sm:text-2xl'>
              Xác nhận bán thuốc theo đơn
            </DialogTitle>
            <DialogDescription className='mt-1 text-base [overflow-wrap:anywhere] text-slate-600 dark:text-muted-foreground'>
              {compliance.customer?.name ?? 'Khách lẻ'} · {sale.lines.length}{' '}
              mặt hàng ·{' '}
              {sale.payments
                ? 'Nhiều phương thức'
                : PAYMENT_METHOD_LABELS[paymentMethod]}
            </DialogDescription>
          </div>
        </DialogHeader>
        <div className='min-h-0 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5'>
          <PrescriptionWarning
            lines={sale.lines}
            units={sale.units}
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
          {sale.discount > 0 && (
            <dl className='space-y-1 border-t pt-3 text-sm tabular-nums'>
              <div className='flex flex-wrap justify-between gap-x-3'>
                <dt>Tiền hàng</dt>
                <dd>{formatMoney(sale.subtotal)}</dd>
              </div>
              <div className='flex flex-wrap justify-between gap-x-3'>
                <dt>Giảm giá</dt>
                <dd>{formatMoney(sale.discount)}</dd>
              </div>
            </dl>
          )}
          <dl className='divide-y rounded-xl bg-slate-100 px-4 py-2 tabular-nums sm:flex sm:divide-x sm:divide-y-0 sm:px-0 sm:py-4 dark:bg-muted'>
            <PaymentAmount label='Cần trả' value={formatMoney(sale.total)} />
            <PaymentAmount
              label={
                !sale.payments && paymentMethod === 'cash'
                  ? 'Khách đưa'
                  : 'Khách thanh toán'
              }
              value={formatMoney(sale.paid)}
            />
            {sale.change > 0 && (
              <PaymentAmount
                label='Tiền thừa'
                value={formatMoney(sale.change)}
                highlight
              />
            )}
            {sale.debt > 0 && (
              <PaymentAmount
                label='Ghi nợ'
                value={formatMoney(sale.debt)}
                highlight
              />
            )}
          </dl>
          {checkout.failure && (
            <div ref={failureRef}>
              <CheckoutFailureAlert
                checkout={checkout}
                discount={sale.discount}
              />
            </div>
          )}
        </div>
        <DialogFooter className='grid shrink-0 grid-cols-[auto_1fr] items-center gap-3 border-t px-4 py-3 sm:grid-cols-[1fr_auto_auto] sm:px-6 sm:py-4'>
          <p className='col-span-2 flex items-start gap-2.5 text-[14px] leading-5 text-slate-600 sm:col-span-1 dark:text-muted-foreground'>
            <Info className='mt-0.5 size-4 shrink-0' aria-hidden />
            Sau khi bán, chỉ có thể hủy hóa đơn.
          </p>
          <Button
            className='h-11 rounded-lg px-3 text-[16px] sm:px-5'
            variant='outline'
            disabled={checkout.busy}
            onClick={() => close(false)}
          >
            <ArrowLeft className='hidden sm:block' aria-hidden /> Quay lại
          </Button>
          <Button
            className='h-11 gap-2 rounded-lg px-2 text-[16px] font-semibold sm:px-5'
            disabled={checkout.busy || !confirmationsOk}
            onClick={confirm}
          >
            {checkout.busy ? (
              <LoaderCircle className='animate-spin' aria-hidden />
            ) : (
              <Check aria-hidden />
            )}
            {checkout.busy ? 'Đang xử lý...' : 'Xác nhận bán'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function PaymentAmount({
  label,
  value,
  highlight,
}: {
  label: string
  value: string
  highlight?: boolean
}) {
  return (
    <div className='flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 py-1 text-base sm:block sm:px-5 sm:py-0'>
      <dt className='font-medium text-slate-600 dark:text-muted-foreground'>
        {label}
      </dt>
      <dd className={highlight ? 'font-bold text-primary' : 'font-semibold'}>
        <span className='block text-lg [overflow-wrap:anywhere] sm:mt-1 sm:text-[clamp(18px,4vw,24px)]'>
          {value}
        </span>
      </dd>
    </div>
  )
}
