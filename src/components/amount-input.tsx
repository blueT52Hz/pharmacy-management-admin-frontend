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
 */
export function MoneyInput({ value, onChange, debounce = 0, className, ...rest }: {
  value?: number
  onChange: (v?: number) => void
  debounce?: number
  className?: string
  id?: string
  placeholder?: string
  'aria-label'?: string
  'aria-invalid'?: boolean
  disabled?: boolean
}) {
  const [text, setText] = useState(formatAmount(value))
  const debounced = useDebouncedValue(text, debounce)
  useEffect(() => {
    if (debounce > 0 && parseAmount(debounced) !== value) onChange(parseAmount(debounced))
  }, [debounced]) // eslint-disable-line react-hooks/exhaustive-deps
  // Giá trị đổi từ ngoài (back/forward, tự rải tiền) → ô hiện đúng.
  useEffect(() => {
    if (parseAmount(text) !== value) setText(formatAmount(value))
  }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Input
      {...rest}
      inputMode='numeric'
      className={cn('h-8 tabular-nums', className)}
      value={text}
      onChange={(e) => {
        const next = formatAmount(parseAmount(e.target.value))
        setText(next)
        if (debounce === 0) onChange(parseAmount(next))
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
