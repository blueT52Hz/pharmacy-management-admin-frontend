import { PAYMENT_METHOD_LABELS, type PaymentMethod } from '@/api/contract'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

const METHODS: PaymentMethod[] = ['cash', 'transfer', 'card']

type Props = {
  method: PaymentMethod
  onMethodChange: (m: PaymentMethod) => void
  transactionCode: string
  onTransactionCodeChange: (v: string) => void
  /** Ẩn radio hình thức (đã chọn ở giỏ) — chỉ còn ô mã giao dịch khi chuyển khoản. */
  hideMethod?: boolean
  disabled?: boolean
}

/** Ô thanh toán dùng chung chế độ BE (POS checkout + hoá đơn bán): hình thức + mã giao dịch. Thẻ BE chưa hỗ trợ. */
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
            {METHODS.map((m) => {
              const unsupported = m === 'card'
              return (
                <div
                  key={m}
                  className='flex items-center gap-2'
                  title={unsupported ? 'BE chưa hỗ trợ thẻ' : undefined}
                >
                  <RadioGroupItem value={m} id={`be-pay-${m}`} disabled={unsupported} />
                  <Label
                    htmlFor={`be-pay-${m}`}
                    className={unsupported ? 'font-normal text-muted-foreground' : 'font-normal'}
                  >
                    {PAYMENT_METHOD_LABELS[m]}
                  </Label>
                </div>
              )
            })}
          </RadioGroup>
        </div>
      )}
      {method === 'transfer' && (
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
