import { forwardRef } from 'react'
import { cn } from '@/lib/utils'
import { posMoney } from '../lib/pos-format'

type Props = Omit<React.ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: number
  onValueChange: (v: number) => void
}

/** Ô tiền kiểu KiotViet: gạch chân, căn phải, tự thêm dấu phẩy hàng nghìn. */
export const PosMoneyInput = forwardRef<HTMLInputElement, Props>(
  ({ value, onValueChange, className, ...rest }, ref) => (
    <input
      ref={ref}
      inputMode='numeric'
      className={cn(
        'focus:border-primary w-full border-b bg-transparent py-1 text-end tabular-nums outline-none disabled:opacity-50',
        className
      )}
      value={posMoney(value)}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '')
        onValueChange(digits ? Number(digits) : 0)
      }}
      {...rest}
    />
  )
)
PosMoneyInput.displayName = 'PosMoneyInput'
