import { useState, type ReactNode } from 'react'
import { EllipsisVertical } from 'lucide-react'
import { PAYMENT_METHOD_LABELS, paymentMethodSchema, BE_PAYMENT_METHODS } from '@/api/contract'
import { isRealInteractions } from '@/api/hooks/use-interactions'
import { useIsMobile } from '@/hooks/use-mobile'
import { cn } from '@/lib/utils'
import { useCartStore } from '@/stores/cart-store'
import { usePatientContextStore } from '@/stores/patient-context-store'
import { Button } from '@/components/ui/button'
import { cashSuggestions, posMoney } from '../lib/pos-format'
import type { PosCheckout } from '../lib/use-checkout'
import type { PosSale } from '../lib/use-pos-sale'
import { CheckoutFailureAlert } from './checkout-failure-alert'
import { CustomerCombobox, POS_PAYMENT_CUSTOMER_SEARCH_ID } from './customer-combobox'
import { PatientContextPopover } from './patient-context-popover'
import { PosMoneyInput } from './pos-money-input'
import { PosMultiPaymentDialog } from './pos-multi-payment-dialog'
import { PosOrderDiscountPopover } from './pos-order-discount-popover'
import { PosPaymentHeader } from './pos-payment-header'
import { PosPaymentLineList } from './pos-payment-line-list'
import { PosPaymentMethodTabs } from './pos-payment-method-tabs'
import { PosPrescriptionFields } from './pos-prescription-fields'
import { PosTransferAccountSelect } from './pos-transfer-account-select'

type Props = {
  sale: PosSale
  checkout: PosCheckout
  onPay: () => void
  /** 'panel' = cột phải Bán nhanh; 'dialog' = hộp thanh toán Bán thường (hai cột, điện thoại một cột). */
  variant: 'panel' | 'dialog'
  className?: string
}

/** Khung thanh toán KiotViet, dùng chung cho Bán nhanh và hộp thanh toán của Bán thường. */
export function PosPaymentPanel({ sale, checkout, onPay, variant, className }: Props) {
  const customerId = useCartStore((s) => s.customerId)
  const paymentMethod = useCartStore((s) => s.paymentMethod)
  const setCustomerId = useCartStore((s) => s.setCustomerId)
  const setPaymentMethod = useCartStore((s) => s.setPaymentMethod)
  const setCustomerPaid = useCartStore((s) => s.setCustomerPaid)
  const customerPaid = useCartStore((s) => s.customerPaid)
  const transactionCode = useCartStore((s) => s.transactionCode)
  const activeTabId = useCartStore((s) => s.activeTabId)
  const isTransfer = sale.beMode && !sale.payments && paymentMethod === 'transfer'
  const patchCart = useCartStore((s) => s.patch)
  const patient = usePatientContextStore((s) => s.patient)
  const setPatient = usePatientContextStore((s) => s.setPatient)
  const resetPatient = usePatientContextStore((s) => s.reset)
  const [multiOpen, setMultiOpen] = useState(false)
  const isMobile = useIsMobile()
  const inDialog = variant === 'dialog'
  const split = inDialog && !isMobile
  const disabled = !sale.canSell
  const hasLines = sale.lines.length > 0
  const cash = !sale.payments && paymentMethod === 'cash'
  const paidLabel = inDialog && cash ? 'Tiền khách đưa' : 'Khách thanh toán'
  const suggestions = cash ? cashSuggestions(sale.total) : []
  const amounts = inDialog && cash && sale.total > 0 && suggestions[0] !== sale.total
    ? [sale.total, ...suggestions]
    : suggestions

  /** Thông tin hoá đơn: khách, người bán, hàng (hộp thanh toán), đơn thuốc. */
  const info = (
    <>
      <section className='space-y-3'>
        <div data-pos-customer={inDialog ? undefined : true} data-tour={inDialog ? undefined : 'pos-customer'}>
          <CustomerCombobox value={customerId} onChange={setCustomerId} disabled={disabled}
            inputId={inDialog ? POS_PAYMENT_CUSTOMER_SEARCH_ID : undefined} />
        </div>
        <PosPaymentHeader disabled={disabled} />
      </section>
      {inDialog && (
        <section className='border-t pt-2'>
          <PosPaymentLineList sale={sale} />
        </section>
      )}
      <section className='border-t pt-4'>
        <PosPrescriptionFields
          key={activeTabId}
          optional={sale.beMode}
          disabled={disabled}
          // BE thật chỉ kiểm tương tác theo thuốc trong giỏ: ẩn ô bệnh nhân để không ai tưởng tuổi / thai / dị ứng đã được kiểm.
          action={isRealInteractions() ? undefined : (
            <PatientContextPopover patient={patient} onChange={setPatient} onReset={resetPatient} />
          )}
        />
      </section>
    </>
  )

  const balance = hasLines && (sale.change > 0 || sale.debt > 0) && (
    <div aria-live='polite' className={cn(inDialog && 'text-sm font-medium', sale.debt > 0 && 'text-primary')}>
      <Row label={sale.change > 0 ? 'Tiền thừa trả khách' : 'Tính vào công nợ'}>
        <span className={cn('tabular-nums', inDialog && 'text-xl font-semibold')}>
          {sale.change > 0 ? posMoney(sale.change) : `- ${posMoney(sale.debt)}`}
        </span>
      </Row>
    </div>
  )

  /** Tiền: tổng hàng, hình thức, khách đưa, tiền thừa / công nợ. */
  const money = (
    <>
      <section className='space-y-2.5 border-t pt-4'>
        <Row label={<span className='text-muted-foreground'>Tổng tiền hàng (SL {sale.totalQty})</span>}>
          <span className='tabular-nums'>{posMoney(sale.subtotal)}</span>
        </Row>
        {/* BE bỏ giảm giá tự do ở bán tại quầy (lỗi bảo mật #6): gửi discountAmount → 400. */}
        {!sale.beMode && (
          <Row label={<span className='text-muted-foreground'>Giảm giá</span>}>
            <PosOrderDiscountPopover discount={sale.discount} discountPct={sale.discountPct} disabled={disabled} />
          </Row>
        )}
      </section>

      <section className='space-y-3 border-t pt-4'>
        <p className='font-medium'>Hình thức thanh toán</p>
        {sale.payments ? (
          <div className='bg-muted/60 space-y-1 rounded-md p-3'>
            {sale.payments.map((p, i) => (
              <Row key={i} label={PAYMENT_METHOD_LABELS[p.method]}>{posMoney(p.amount)}</Row>
            ))}
          </div>
        ) : (
          <div className='flex items-center gap-2'>
            <PosPaymentMethodTabs methods={sale.beMode ? BE_PAYMENT_METHODS : paymentMethodSchema.options}
              value={paymentMethod} disabled={disabled} onChange={setPaymentMethod} />
            {/* BE thu một lần một hình thức → không chia nhiều phương thức. */}
            {!sale.beMode && (
              <Button type='button' variant='ghost' size='icon' className='bg-muted size-8' disabled={disabled}
                aria-label='Thanh toán nhiều phương thức' onClick={() => setMultiOpen(true)}>
                <EllipsisVertical className='size-5' />
              </Button>
            )}
          </div>
        )}

        {isTransfer && <PosTransferAccountSelect disabled={disabled} />}

        {sale.beMode && !sale.payments && paymentMethod === 'card' && (
          <Row label='Mã giao dịch'>
            <input
              maxLength={100}
              disabled={disabled}
              placeholder='Tuỳ chọn'
              aria-label='Mã giao dịch'
              className='focus:border-primary w-44 border-b bg-transparent py-1 text-end outline-none'
              value={transactionCode ?? ''}
              onChange={(e) => patchCart({ transactionCode: e.target.value || undefined })}
            />
          </Row>
        )}

        {!isTransfer && (
          <Row label={paidLabel}>
            {sale.payments ? (
              <button type='button' className='w-36 border-b py-1 text-end text-lg tabular-nums' onClick={() => setMultiOpen(true)}>
                {posMoney(sale.paid)}
              </button>
            ) : (
              <PosMoneyInput id='pos-customer-paid' aria-label={paidLabel}
                className={inDialog
                  ? 'bg-background placeholder:text-foreground focus:ring-primary/15 h-11 w-1/2 min-w-0 rounded-lg border px-3 text-xl font-semibold focus:ring-3'
                  : 'w-40 text-lg'}
                allowEmpty placeholder={posMoney(sale.total)}
                value={customerPaid} disabled={disabled} onValueChange={setCustomerPaid} />
            )}
          </Row>
        )}

        {amounts.length > 0 && (
          <div className={cn('grid gap-2', inDialog ? 'grid-cols-3' : 'grid-cols-4')}>
            {amounts.map((v) => (
              <button key={v} type='button' disabled={disabled} aria-pressed={sale.paid === v}
                onClick={() => setCustomerPaid(v)}
                className={cn(
                  'bg-background hover:bg-muted rounded-md border py-1.5 tabular-nums transition-colors active:translate-y-px disabled:opacity-50',
                  inDialog && 'focus-visible:ring-ring min-h-10 rounded-lg text-[clamp(0.75rem,3.5vw,0.875rem)] font-medium focus-visible:ring-2',
                  sale.paid === v && 'border-primary text-primary bg-primary/5'
                )}>
                {inDialog && v === sale.total ? 'Trả đủ' : posMoney(v)}
              </button>
            ))}
          </div>
        )}

        {!inDialog && balance}
      </section>
    </>
  )

  const footer = (
    <footer className='shrink-0 space-y-3 border-t pt-4'>
      <div className='flex items-baseline justify-between gap-4'>
        <span className='font-medium'>Khách cần trả</span>
        <span className={cn('text-primary font-semibold tracking-tight tabular-nums', inDialog ? 'text-[1.75rem] leading-tight' : 'text-2xl')}>{posMoney(sale.total)}</span>
      </div>
      {inDialog && balance}
      <CheckoutFailureAlert checkout={checkout} discount={sale.discount} />
      {hasLines && sale.blockers.length > 0 && (
        <ul className='text-destructive space-y-0.5 text-xs'>
          {sale.blockers.map((b) => <li key={b}>• {b}</li>)}
        </ul>
      )}
      <Button size='lg' data-tour='pos-pay-button' className={cn('h-14 w-full rounded-xl text-lg font-medium', inDialog ? 'font-semibold' : 'uppercase')}
        disabled={disabled || checkout.busy} onClick={onPay}>
        {checkout.busy ? 'Đang xử lý...' : 'Thanh toán'}
      </Button>
    </footer>
  )

  // Thân cuộn: mở đơn thuốc không còn ép nhỏ phần tiền; chân (tổng + nút) luôn ghim dưới.
  const scroll = 'min-h-0 flex-1 space-y-4 overflow-y-auto pb-4 text-sm'

  return (
    <>
      {split ? (
        <div className={cn('grid min-h-0 grid-cols-[minmax(0,1fr)_min(52%,27rem)] grid-rows-[minmax(0,1fr)]', className)}>
          <div className={cn(scroll, 'px-6 pt-4')}>{info}</div>
          {/* Cột tiền: nền khác nhẹ ngăn hai cột; bỏ vạch kẻ đầu cột. */}
          <div className='bg-muted/30 flex min-h-0 flex-col border-s px-6 pt-4 pb-6'>
            <div className={cn(scroll, '[&>section:first-child]:border-t-0 [&>section:first-child]:pt-0')}>{money}</div>
            {footer}
          </div>
        </div>
      ) : (
        <div className={cn('flex h-full min-h-0 flex-col', inDialog && 'px-4 pt-4 pb-4', className)}>
          <div className={scroll}>{info}{money}</div>
          {footer}
        </div>
      )}
      <PosMultiPaymentDialog open={multiOpen} onOpenChange={setMultiOpen} total={sale.total} paid={sale.paid} />
    </>
  )
}

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className='flex items-center justify-between gap-4'>
      <span>{label}</span>
      {children}
    </div>
  )
}
