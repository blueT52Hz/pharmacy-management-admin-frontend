import { BE_PAYMENT_METHODS, PAYMENT_METHOD_LABELS, type PaymentMethod } from '@/api/contract'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

const METHODS: readonly PaymentMethod[] = BE_PAYMENT_METHODS

type Props = {
  method: PaymentMethod
  onMethodChange: (m: PaymentMethod) => void
  transactionCode: string
  onTransactionCodeChange: (v: string) => void
  /** Ẩn radio hình thức (đã chọn ở giỏ) — chỉ còn ô mã giao dịch khi chuyển khoản. */
  hideMethod?: boolean
  disabled?: boolean
}

/** Ô thanh toán dùng chung chế độ BE (POS checkout + hoá đơn bán): hình thức + mã giao dịch (chuyển khoản / thẻ). */
export function BePayFields({
  method, onMethodChange, transactionCode, onTransactionCodeChange, hideMethod, disabled,
}: Props) {
  return (
    <div className='space-y-3'>
      {!hideMethod && (
        <div className='space-y-1.5'>
          <Label>Hình thức thanh toán</Label>
          <RadioGroup
            value={method}
            disabled={disabled}
            onValueChange={(v) => onMethodChange(v as PaymentMethod)}
            className='gap-1.5'
          >
            {METHODS.map((m) => (
              <div key={m} className='flex items-center gap-2'>
                <RadioGroupItem value={m} id={`be-pay-${m}`} />
                <Label htmlFor={`be-pay-${m}`} className='font-normal'>
                  {PAYMENT_METHOD_LABELS[m]}
                </Label>
              </div>
            ))}
          </RadioGroup>
        </div>
      )}
      {method !== 'cash' && (
        <div className='space-y-1.5'>
          <Label htmlFor='be-pay-code'>Mã giao dịch</Label>
          <Input
            id='be-pay-code'
            maxLength={100}
            disabled={disabled}
            placeholder='Tuỳ chọn, tối đa 100 ký tự'
            value={transactionCode}
            onChange={(e) => onTransactionCodeChange(e.target.value)}
          />
        </div>
      )}
    </div>
  )
}
