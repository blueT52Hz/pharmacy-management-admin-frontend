import { useState } from 'react'
import { EllipsisVertical } from 'lucide-react'
import { PAYMENT_METHOD_LABELS, paymentMethodSchema, BE_PAYMENT_METHODS } from '@/api/contract'
import { cn } from '@/lib/utils'
import { useCartStore } from '@/stores/cart-store'
import { usePatientContextStore } from '@/stores/patient-context-store'
import { Button } from '@/components/ui/button'
import { cashSuggestions, posMoney } from '../lib/pos-format'
import type { PosCheckout } from '../lib/use-checkout'
import type { PosSale } from '../lib/use-pos-sale'
import { CheckoutFailureAlert } from './checkout-failure-alert'
import { CustomerCombobox } from './customer-combobox'
import { PatientContextPopover } from './patient-context-popover'
import { PosMoneyInput } from './pos-money-input'
import { PosMultiPaymentDialog } from './pos-multi-payment-dialog'
import { PosOrderDiscountPopover } from './pos-order-discount-popover'
import { PosPaymentHeader } from './pos-payment-header'
import { PosPaymentMethodTabs } from './pos-payment-method-tabs'
import { PosPrescriptionFields } from './pos-prescription-fields'
import { PosTransferAccountSelect } from './pos-transfer-account-select'
import { PriceBookSelect } from './price-book-select'

type Props = {
  sale: PosSale
  checkout: PosCheckout
  onPay: () => void
  /** 'panel' = cột phải Bán nhanh (có ô tìm khách); 'drawer' = ngăn kéo Bán thường (tên khách in đậm). */
  variant: 'panel' | 'drawer'
  className?: string
}

/** Khung thanh toán KiotViet, dùng chung cho Bán nhanh và ngăn kéo của Bán thường. */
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
  const disabled = !sale.canSell
  const hasLines = sale.lines.length > 0

  return (
    <div className={cn('flex h-full min-h-0 flex-col gap-4', className)}>
      <PosPaymentHeader disabled={disabled} />

      <Row label='Bảng giá'><PriceBookSelect disabled={disabled} /></Row>

      {variant === 'panel' ? (
        <div data-pos-customer data-tour='pos-customer'>
          <CustomerCombobox value={customerId} onChange={setCustomerId} disabled={disabled} />
        </div>
      ) : (
        <p className='text-lg font-bold'>{sale.compliance.customer?.name ?? 'Khách lẻ'}</p>
      )}

      {/* Hàng 1: đơn thuốc + nút bệnh nhân; khung đơn thuốc xuống dòng riêng, rộng hết khung. */}
      <PosPrescriptionFields
        key={activeTabId}
        optional={sale.beMode}
        disabled={disabled}
        action={<PatientContextPopover patient={patient} onChange={setPatient} onReset={resetPatient} />}
      />

      <div className='min-h-0 flex-1 space-y-4 overflow-y-auto border-t border-dashed pt-4 text-sm'>
        <Row label='Tổng SL'>
          <span className='tabular-nums'>{sale.totalQty}</span>
        </Row>
        <Row label='Tổng tiền hàng'>
          <span className='text-base tabular-nums'>{posMoney(sale.subtotal)}</span>
        </Row>
        {/* BE bỏ giảm giá tự do ở bán tại quầy (lỗi bảo mật #6): gửi discountAmount → 400. */}
        {!sale.beMode && (
          <Row label='Giảm giá'>
            <PosOrderDiscountPopover discount={sale.discount} discountPct={sale.discountPct} disabled={disabled} />
          </Row>
        )}
        <Row label={<b>Khách cần trả</b>}>
          <span className='text-primary text-lg font-bold tabular-nums'>{posMoney(sale.total)}</span>
        </Row>
        {!isTransfer && (
          <Row label={<b>Khách thanh toán</b>}>
            {sale.payments ? (
              <button type='button' className='w-36 border-b py-1 text-end text-lg tabular-nums' onClick={() => setMultiOpen(true)}>
                {posMoney(sale.paid)}
              </button>
            ) : (
              // Ô trống = khách trả đủ (paid = customerPaid ?? total) → tổng tiền hiện mờ; gõ "0" = nợ hết.
              <PosMoneyInput id='pos-customer-paid' aria-label='Khách thanh toán' className='w-36 text-lg'
                allowEmpty placeholder={posMoney(sale.total)}
                value={customerPaid} disabled={disabled} onValueChange={setCustomerPaid} />
            )}
          </Row>
        )}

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
              className='w-44 border-b bg-transparent py-1 text-end outline-none'
              value={transactionCode ?? ''}
              onChange={(e) => patchCart({ transactionCode: e.target.value || undefined })}
            />
          </Row>
        )}

        {!sale.payments && paymentMethod === 'cash' && sale.total > 0 && (
          <div className='bg-muted/60 grid grid-cols-4 gap-2 rounded-md p-3'>
            {cashSuggestions(sale.total).map((v) => (
              <button key={v} type='button' disabled={disabled} onClick={() => setCustomerPaid(v)}
                className={cn('bg-background rounded-full border py-1.5 tabular-nums', sale.paid === v && 'border-primary text-primary')}>
                {posMoney(v)}
              </button>
            ))}
          </div>
        )}

        {hasLines && sale.change > 0 && <Row label='Tiền thừa trả khách'>{posMoney(sale.change)}</Row>}
        {hasLines && sale.debt > 0 && (
          <Row label={<span className='text-primary'>Tính vào công nợ</span>}>- {posMoney(sale.debt)}</Row>
        )}
      </div>

      <div className='space-y-2'>
        <CheckoutFailureAlert checkout={checkout} discount={sale.discount} />
        {hasLines && sale.blockers.length > 0 && (
          <ul className='text-destructive space-y-0.5 text-xs'>
            {sale.blockers.map((b) => <li key={b}>• {b}</li>)}
          </ul>
        )}
        <Button size='lg' data-tour='pos-pay-button' className='h-[61px] w-full rounded-xl text-lg font-medium uppercase'
          disabled={disabled || checkout.busy} onClick={onPay}>
          {checkout.busy ? 'Đang xử lý...' : 'Thanh toán'}
        </Button>
      </div>

      <PosMultiPaymentDialog open={multiOpen} onOpenChange={setMultiOpen} total={sale.total} paid={sale.paid} />
    </div>
  )
}

function Row({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className='flex items-center justify-between gap-4'>
      <span>{label}</span>
      {children}
    </div>
  )
}
