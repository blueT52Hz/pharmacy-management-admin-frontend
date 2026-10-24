import { useState } from 'react'
import {
  PAYMENT_METHOD_LABELS,
  type InteractionOverrideInput,
  type SalesOrderDetail,
} from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { useDrugCatalog } from '@/hooks/use-drug-catalog'
import { formatMoney } from '@/lib/format-display'
import { useCartStore } from '@/stores/cart-store'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { computeCartSubtotal } from '../lib/cart-subtotal'
import { useBeCheckout } from '../lib/use-be-checkout'
import { useCartCompliance } from '../lib/use-cart-compliance'
import { useMockCheckout } from '../lib/use-mock-checkout'
import { useSelectedPriceBook } from '../lib/use-selected-price-book'
import { CheckoutBeDialogs } from './checkout-be-dialogs'
import { CheckoutBeFailure } from './checkout-be-failure'
import { CheckoutBeFields } from './checkout-be-fields'
import { PrescriptionWarning } from './prescription-warning'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCompleted: (order: SalesOrderDetail) => void
  /** Ghi đè cảnh báo major đã được xác thực mật khẩu — gắn vào hoá đơn (mock + BE `interactionOverride`). */
  interactionOverride?: InteractionOverrideInput
}

export function CheckoutDialog({ open, onOpenChange, onCompleted, interactionOverride }: Props) {
  const beMode = isRealDomain('sales-order')
  const cart = useCartStore()
  const { drugById } = useDrugCatalog()
  const book = useSelectedPriceBook()
  const compliance = useCartCompliance()

  const [rxConfirmed, setRxConfirmed] = useState(false)
  const [controlledConfirmed, setControlledConfirmed] = useState(false)
  // Trường riêng chế độ BE.
  const [txCode, setTxCode] = useState('')
  const [rxCode, setRxCode] = useState('')
  const [rxDoctor, setRxDoctor] = useState('')
  const [cancelOpen, setCancelOpen] = useState(false)
  const [leaveOpen, setLeaveOpen] = useState(false)

  const done = (order: SalesOrderDetail) => {
    setRxConfirmed(false)
    setControlledConfirmed(false)
    setTxCode('')
    setRxCode('')
    setRxDoctor('')
    onOpenChange(false)
    onCompleted(order)
  }
  const mock = useMockCheckout({ interactionOverride, onSuccess: done })
  // Đơn hết hạn/bị huỷ (1701): đóng hộp, pending đã null nên không bật hộp nhắc.
  const be = useBeCheckout({ interactionOverride, onSuccess: done, onExpired: () => onOpenChange(false) })

  const busy = beMode ? be.busy : mock.busy
  const subtotal = computeCartSubtotal(cart.lines, drugById, beMode ? undefined : book)
  const needRx = compliance.rxDrugs.length > 0
  const rxOnly = compliance.rxDrugs.filter((d) => !d.isControlled)
  const hasControlled = compliance.controlledDrugs.length > 0

  const beFields = {
    transactionCode: txCode,
    prescription: needRx ? { code: rxCode, prescriberName: rxDoctor } : undefined,
  }
  const confirmationsOk = beMode
    ? (!needRx || (!!rxCode.trim() && !!rxDoctor.trim())) &&
      (!hasControlled || (!!compliance.customer && compliance.customerHasPhone))
    : (rxOnly.length === 0 || rxConfirmed) &&
      (!hasControlled || (controlledConfirmed && !!compliance.customer && compliance.customerHasPhone))

  const close = (next: boolean) => {
    // Đang gửi thì không cho đóng: bước 2 chưa xong mà đóng là mất dấu kết quả.
    if (busy) return
    // BE: còn đơn PENDING đang giữ hàng → nhắc bằng Dialog app (không dùng hộp thoại trình duyệt).
    if (!next && beMode && be.pending) return setLeaveOpen(true)
    if (!next) {
      mock.resetFailure()
      be.resetFailure()
      setRxConfirmed(false)
      setControlledConfirmed(false)
    }
    onOpenChange(next)
  }

  const failure = mock.failure
  return (
    <>
      <Dialog open={open} onOpenChange={close}>
        <DialogContent className='max-h-[90vh] max-w-lg overflow-y-auto'>
          <DialogHeader>
            <DialogTitle>Xác nhận bán hàng</DialogTitle>
            <DialogDescription>
              Kiểm tra lại trước khi trừ kho. Hoá đơn đã hoàn tất chỉ huỷ được, không sửa.
            </DialogDescription>
          </DialogHeader>

          <dl className='space-y-1 text-sm'>
            <Row label='Số mặt hàng' value={String(cart.lines.length)} />
            <Row label='Khách hàng' value={compliance.customer?.name ?? 'Khách lẻ'} />
            <Row label='Thanh toán' value={PAYMENT_METHOD_LABELS[cart.paymentMethod]} />
            <Row label='Giảm giá' value={formatMoney(cart.discount)} />
            <div className='flex justify-between border-t pt-2 text-base font-bold'>
              <dt>Tổng tiền</dt>
              <dd>{formatMoney(Math.max(0, subtotal - cart.discount))}</dd>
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
            disabled={busy}
          />

          {beMode && (
            <CheckoutBeFields
              method={cart.paymentMethod}
              transactionCode={txCode}
              onTransactionCodeChange={setTxCode}
              needPrescription={needRx}
              rxCode={rxCode}
              onRxCodeChange={setRxCode}
              rxDoctor={rxDoctor}
              onRxDoctorChange={setRxDoctor}
              disabled={busy}
            />
          )}

          {beMode && be.failure && (
            <CheckoutBeFailure
              failure={be.failure}
              pending={be.pending}
              busy={busy}
              onRetry={() => void be.retryPay(beFields)}
              onCancel={() => setCancelOpen(true)}
            />
          )}
          {!beMode && failure && (
            <Alert variant='destructive'>
              <AlertTitle>
                {failure.code === 'INSUFFICIENT_STOCK' ? 'Không đủ tồn kho' : 'Chưa bán được'}
              </AlertTitle>
              <AlertDescription className='space-y-1'>
                <p>{failure.message}</p>
                {failure.code === 'INSUFFICIENT_STOCK' && (
                  <p>Đóng hộp thoại này, giảm số lượng trong giỏ rồi bán lại.</p>
                )}
                {failure.draftCode ? (
                  <p>
                    Hoá đơn <strong>{failure.draftCode}</strong> đã được lưu ở
                    trạng thái nháp. Bạn không cần nhập lại: bấm &quot;Xác nhận
                    bán&quot; để thử lại, hoặc vào mục Hoá đơn để hoàn tất sau.
                  </p>
                ) : (
                  <p>Chưa có hoá đơn nào được tạo, giỏ hàng vẫn còn nguyên.</p>
                )}
              </AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button variant='outline' disabled={busy} onClick={() => close(false)}>
              Quay lại giỏ
            </Button>
            <Button
              disabled={busy || !confirmationsOk}
              onClick={() => void (beMode ? be.confirm(beFields) : mock.confirm())}
            >
              {busy ? 'Đang xử lý...' : 'Xác nhận bán'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {beMode && (
        <CheckoutBeDialogs
          pendingCode={be.pending?.code}
          cancelOpen={cancelOpen}
          onCancelOpenChange={setCancelOpen}
          onCancelConfirm={be.cancelPending}
          leaveOpen={leaveOpen}
          onLeaveOpenChange={setLeaveOpen}
          onLeaveConfirm={() => {
            setLeaveOpen(false)
            be.resetFailure()
            onOpenChange(false)
          }}
        />
      )}
    </>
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
