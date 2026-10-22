import { useEffect } from 'react'
import {
  PAYMENT_METHOD_LABELS,
  paymentMethodSchema,
  type PaymentMethod,
} from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { useCartStore } from '@/stores/cart-store'
import { BeMissing, BeMissingNote } from '@/components/be-missing'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'
import { CustomerCombobox } from './customer-combobox'

const PAYMENT_METHODS = paymentMethodSchema.options

/** Giảm giá, thanh toán, khách hàng, ghi chú — các trường của hoá đơn ngoài danh sách dòng. */
export function CartSummaryFields({ disabled }: { disabled?: boolean }) {
  const discount = useCartStore((s) => s.discount)
  const paymentMethod = useCartStore((s) => s.paymentMethod)
  const customerId = useCartStore((s) => s.customerId)
  const note = useCartStore((s) => s.note)
  const setDiscount = useCartStore((s) => s.setDiscount)
  const setPaymentMethod = useCartStore((s) => s.setPaymentMethod)
  const setCustomerId = useCartStore((s) => s.setCustomerId)
  const setNote = useCartStore((s) => s.setNote)

  // Chế độ BE: giảm giá + thẻ BE chưa có → khoá, giỏ ép về 0 / tiền mặt (không gửi lên BE).
  const beMode = isRealDomain('sales-order')
  useEffect(() => {
    if (!beMode) return
    if (discount !== 0) setDiscount(0)
    if (paymentMethod === 'card') setPaymentMethod('cash')
  }, [beMode, discount, paymentMethod, setDiscount, setPaymentMethod])

  return (
    <div className='space-y-3'>
      <div className='space-y-1.5'>
        <Label>Khách hàng</Label>
        <CustomerCombobox
          value={customerId}
          onChange={setCustomerId}
          disabled={disabled}
        />
      </div>

      <div className='grid grid-cols-2 gap-3'>
        <div className='space-y-1.5'>
          <Label htmlFor='pos-discount'>Giảm giá (₫)</Label>
          <Input
            id='pos-discount'
            type='number'
            min={0}
            step={1000}
            placeholder='0'
            disabled={disabled || beMode}
            value={discount === 0 ? '' : discount}
            onChange={(e) => {
              const n = Number(e.target.value)
              setDiscount(Number.isFinite(n) && n > 0 ? n : 0)
            }}
          />
          {beMode && <BeMissingNote />}
        </div>
        <div className='space-y-1.5'>
          <Label>Thanh toán</Label>
          <RadioGroup
            value={paymentMethod}
            disabled={disabled}
            onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}
            className='gap-1.5'
          >
            {PAYMENT_METHODS.map((m) => (
              <div key={m} className='flex items-center gap-2'>
                <RadioGroupItem
                  value={m}
                  id={`pos-pay-${m}`}
                  disabled={beMode && m === 'card'}
                />
                <Label htmlFor={`pos-pay-${m}`} className='font-normal'>
                  {beMode && m === 'card' ? (
                    <BeMissing>{PAYMENT_METHOD_LABELS[m]}</BeMissing>
                  ) : (
                    PAYMENT_METHOD_LABELS[m]
                  )}
                </Label>
              </div>
            ))}
          </RadioGroup>
        </div>
      </div>

      <div className='space-y-1.5'>
        <Label htmlFor='pos-note'>Ghi chú</Label>
        <Textarea
          id='pos-note'
          rows={2}
          disabled={disabled}
          value={note ?? ''}
          onChange={(e) => setNote(e.target.value || undefined)}
        />
      </div>
    </div>
  )
}
