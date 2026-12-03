import { PAYMENT_METHOD_LABELS, type PaymentMethod } from '@/api/contract'
import { cn } from '@/lib/utils'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

/** Hình thức thanh toán dạng nút phân đoạn (vẫn là radio group để dùng được bằng bàn phím). */
export function PosPaymentMethodTabs({ methods, value, onChange, disabled }: {
  methods: readonly PaymentMethod[]
  value: PaymentMethod
  onChange: (m: PaymentMethod) => void
  disabled?: boolean
}) {
  return (
    <RadioGroup value={value} disabled={disabled} aria-label='Hình thức thanh toán'
      className='bg-muted flex min-w-0 flex-1 gap-1 rounded-lg p-1'
      onValueChange={(v) => onChange(v as PaymentMethod)}>
      {methods.map((m) => (
        <label key={m}
          className={cn(
            'flex flex-auto cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-center whitespace-nowrap',
            'has-focus-visible:ring-ring has-focus-visible:ring-2',
            value === m ? 'bg-background text-primary font-medium shadow-sm' : 'text-muted-foreground',
            disabled && 'cursor-not-allowed opacity-50'
          )}>
          <RadioGroupItem value={m} className='sr-only' /> {PAYMENT_METHOD_LABELS[m]}
        </label>
      ))}
    </RadioGroup>
  )
}
