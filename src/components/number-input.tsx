import { useState } from 'react'
import { Input } from '@/components/ui/input'

type Props = Omit<React.ComponentProps<'input'>, 'type' | 'value' | 'onChange'> & {
  value?: number | null
  onValueChange: (v: number) => void
  /** Giá trị khi ô trống (mặc định 0) — hiện thành số mờ (placeholder) thay vì điền sẵn. */
  emptyValue?: number
  /**
   * false (mặc định): số nguyên không âm — ô chữ tách nghìn "1.000.000" như MoneyInput, gõ/dán
   * "1.000.000" vẫn hiểu là 1000000. true: số lẻ (%...) — giữ type='number'.
   */
  decimal?: boolean
}

const fmtInt = (n: number) => Math.round(n).toLocaleString('vi-VN')

/**
 * Ô số không điền sẵn giá trị mặc định: ô trống + placeholder = `emptyValue`,
 * xoá trắng → onValueChange(emptyValue). Giữ chữ đang gõ cục bộ để phân biệt "trống" và "đã gõ 0"
 * (gõ "0" vẫn hiện "0"). Giá trị từ ngoài bằng emptyValue (vd hàng đã lưu = 0) → hiện trống.
 */
export function NumberInput({ value, onValueChange, emptyValue = 0, decimal = false, placeholder, ...rest }: Props) {
  const show = (n?: number | null) => (n == null || n === emptyValue ? '' : decimal ? String(n) : fmtInt(n))
  const read = (t: string) => {
    if (!decimal) {
      const digits = t.replace(/\D/g, '')
      return digits ? Number(digits) : emptyValue
    }
    const n = Number(t)
    return t.trim() === '' || !Number.isFinite(n) ? emptyValue : n
  }
  const [text, setText] = useState(show(value))
  const [prev, setPrev] = useState(value)
  // Giá trị đổi từ ngoài (reset form, kẹp min/max) → ô hiện theo; không đè chữ đang gõ cùng giá trị.
  if (value !== prev) {
    setPrev(value)
    if (read(text) !== (value ?? emptyValue)) setText(show(value))
  }
  return (
    <Input
      inputMode={decimal ? 'decimal' : 'numeric'}
      {...rest}
      type={decimal ? 'number' : 'text'}
      placeholder={placeholder ?? (decimal ? String(emptyValue) : fmtInt(emptyValue))}
      value={text}
      onChange={(e) => {
        const raw = e.target.value
        if (decimal) {
          setText(raw)
          onValueChange(read(raw))
          return
        }
        const digits = raw.replace(/\D/g, '')
        setText(digits ? fmtInt(Number(digits)) : '')
        onValueChange(read(digits))
      }}
    />
  )
}
