import { useEffect, useState } from 'react'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { acceptIntText, formatAmount, parseAmount } from '@/lib/int-input'
import { cn } from '@/lib/utils'
import { InputClearButton } from '@/components/input-clear-button'
import { Input } from '@/components/ui/input'

/**
 * Ô tiền có dấu chấm hàng nghìn. `debounce` > 0: gõ xong mới gọi onChange (bộ lọc ghi URL);
 * = 0: gọi ngay (ô trong form/dialog).
 * `emptyValue` (vd 0): ô trống = giá trị này — hiện số mờ (placeholder) thay vì điền sẵn, xoá trắng
 * → onChange(emptyValue). Gõ "0" vẫn hiện "0"; giá trị từ ngoài bằng emptyValue → ô trống.
 */
export function MoneyInput({ value, onChange, debounce = 0, emptyValue, placeholder, className, clearable = false, ...rest }: {
  value?: number
  onChange: (v?: number) => void
  debounce?: number
  emptyValue?: number
  /** Nút X xoá nhanh khi ô có chữ (mặc định tắt). */
  clearable?: boolean
  className?: string
  id?: string
  placeholder?: string
  'aria-label'?: string
  'aria-invalid'?: boolean
  disabled?: boolean
  onBlur?: React.FocusEventHandler<HTMLInputElement>
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>
}) {
  // Chữ trong ô → số (trống = emptyValue); số → chữ (bằng emptyValue = trống, hiện placeholder).
  const read = (t: string) => parseAmount(t) ?? emptyValue
  const show = (n?: number) => (emptyValue !== undefined && n === emptyValue ? '' : formatAmount(n))
  const [text, setText] = useState(show(value))
  const debounced = useDebouncedValue(text, debounce)
  useEffect(() => {
    if (debounce > 0 && read(debounced) !== value) onChange(read(debounced))
  }, [debounced]) // eslint-disable-line react-hooks/exhaustive-deps
  // Giá trị đổi từ ngoài (back/forward, tự rải tiền) → ô hiện đúng.
  const [prev, setPrev] = useState(value)
  if (value !== prev) {
    setPrev(value)
    if (read(text) !== value) setText(show(value))
  }
  const change = (raw: string) => {
    const accepted = acceptIntText(text, raw)
    if (accepted === null) return
    const next = formatAmount(parseAmount(accepted))
    setText(next)
    if (debounce === 0) onChange(read(next))
  }
  const input = (ref?: React.Ref<HTMLInputElement>) => (
    <Input
      {...rest}
      ref={ref}
      inputMode='numeric'
      className={cn('h-8 tabular-nums', clearable && 'pe-8', className)}
      placeholder={placeholder ?? (emptyValue === undefined ? undefined : formatAmount(emptyValue))}
      value={text}
      onChange={(e) => change(e.target.value)}
    />
  )
  if (!clearable) return input()
  return <InputClearButton show={text !== '' && !rest.disabled} onClear={() => change('')} render={input} />
}

/** Ô Từ/Tới của cột lọc (Tổng mua, Tổng bán, Nợ hiện tại): nhãn trái + ô tiền debounce 400ms. */
export function AmountInput({ label, ariaPrefix, value, onChange }: {
  label: string
  ariaPrefix: string
  value?: number
  onChange: (v?: number) => void
}) {
  return (
    <div className='grid grid-cols-[2rem_1fr] items-center gap-2 text-sm'>
      <span className='text-muted-foreground'>{label}</span>
      <MoneyInput debounce={400} placeholder='Nhập giá trị' aria-label={`${ariaPrefix} ${label.toLowerCase()}`} value={value} onChange={onChange} />
    </div>
  )
}
