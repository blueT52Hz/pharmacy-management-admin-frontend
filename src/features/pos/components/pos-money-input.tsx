import { forwardRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { posMoney } from '../lib/pos-format'

type Base = Omit<React.ComponentProps<'input'>, 'value' | 'onChange'> & {
  /** Giá trị khi ô trống (mặc định 0): hiện số mờ (placeholder) thay vì điền sẵn "0". */
  emptyValue?: number
}
type Props = Base & (
  | { allowEmpty?: false; value: number; onValueChange: (v: number) => void }
  /** Ô trống = undefined (caller tự hiểu, vd khách trả đủ); value 0 hiện "0" như số thường. */
  | { allowEmpty: true; value?: number; onValueChange: (v?: number) => void }
)

/**
 * Ô tiền kiểu KiotViet: gạch chân, căn phải, tự thêm dấu chấm hàng nghìn.
 * Ô trống = `emptyValue` (placeholder mờ) — gõ thẳng không phải xoá "0"; gõ "0" vẫn hiện "0".
 */
export const PosMoneyInput = forwardRef<HTMLInputElement, Props>(
  ({ value, onValueChange, emptyValue = 0, allowEmpty, placeholder, className, ...rest }, ref) => {
    const emit = onValueChange as (v?: number) => void
    const show = (n?: number) => (n === undefined || (!allowEmpty && n === emptyValue) ? '' : posMoney(n))
    const read = (t: string) => {
      const digits = t.replace(/\D/g, '')
      return digits ? Number(digits) : allowEmpty ? undefined : emptyValue
    }
    const [text, setText] = useState(show(value))
    const [prev, setPrev] = useState(value)
    // Giá trị đổi từ ngoài (gợi ý mệnh giá, kẹp tối đa) → ô hiện theo.
    if (value !== prev) {
      setPrev(value)
      if (read(text) !== value) setText(show(value))
    }
    return (
      <input
        ref={ref}
        inputMode='numeric'
        className={cn(
          'focus:border-primary placeholder:text-muted-foreground/60 w-full border-b bg-transparent py-1 text-end tabular-nums outline-none disabled:opacity-50',
          className
        )}
        placeholder={placeholder ?? posMoney(emptyValue)}
        value={text}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '')
          setText(digits ? posMoney(Number(digits)) : '')
          emit(read(digits))
        }}
        {...rest}
      />
    )
  }
)
PosMoneyInput.displayName = 'PosMoneyInput'
