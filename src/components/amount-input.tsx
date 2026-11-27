import { useEffect, useState } from 'react'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'

/** "1.200.000" → 1200000; rỗng → undefined. Chỉ giữ chữ số (số tiền không âm). */
export const parseAmount = (v: string) => {
  const digits = v.replace(/\D/g, '')
  return digits ? Number(digits) : undefined
}
/** Làm tròn tới đồng: số lẻ (giá nhập lẻ) không hiện "1.234,5" rồi đọc lại thành 12345. */
export const formatAmount = (n?: number) => (n === undefined ? '' : Math.round(n).toLocaleString('vi-VN'))

/**
 * Ô tiền có dấu chấm hàng nghìn. `debounce` > 0: gõ xong mới gọi onChange (bộ lọc ghi URL);
 * = 0: gọi ngay (ô trong form/dialog).
 * `emptyValue` (vd 0): ô trống = giá trị này — hiện số mờ (placeholder) thay vì điền sẵn, xoá trắng
 * → onChange(emptyValue). Gõ "0" vẫn hiện "0"; giá trị từ ngoài bằng emptyValue → ô trống.
 */
export function MoneyInput({ value, onChange, debounce = 0, emptyValue, placeholder, className, ...rest }: {
  value?: number
  onChange: (v?: number) => void
  debounce?: number
  emptyValue?: number
  className?: string
  id?: string
  placeholder?: string
  'aria-label'?: string
  'aria-invalid'?: boolean
  disabled?: boolean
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
  return (
    <Input
      {...rest}
      inputMode='numeric'
      className={cn('h-8 tabular-nums', className)}
      placeholder={placeholder ?? (emptyValue === undefined ? undefined : formatAmount(emptyValue))}
      value={text}
      onChange={(e) => {
        const next = formatAmount(parseAmount(e.target.value))
        setText(next)
        if (debounce === 0) onChange(read(next))
      }}
    />
  )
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
