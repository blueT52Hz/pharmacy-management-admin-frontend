import { useState, type Ref } from 'react'
import { acceptIntText } from '@/lib/int-input'
import { cn } from '@/lib/utils'
import { InputClearButton } from '@/components/input-clear-button'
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
  /** Nút X xoá nhanh khi ô có chữ (mặc định tắt). */
  clearable?: boolean
}

/** Gắn một node vào nhiều ref (ref của caller + ref nội bộ của nút X) — không ref nào đè ref nào. */
function mergeRefs<T>(...refs: (Ref<T> | undefined)[]): Ref<T> {
  return (node: T | null) => {
    const cleanups: (() => void)[] = []
    for (const r of refs) {
      if (typeof r === 'function') {
        const c = r(node) as unknown
        cleanups.push(typeof c === 'function' ? (c as () => void) : () => r(null))
      } else if (r) {
        r.current = node
        cleanups.push(() => { r.current = null })
      }
    }
    return () => cleanups.forEach((f) => f())
  }
}

const fmtInt = (n: number) => Math.round(n).toLocaleString('vi-VN')

/**
 * Ô số không điền sẵn giá trị mặc định: ô trống + placeholder = `emptyValue`,
 * xoá trắng → onValueChange(emptyValue). Giữ chữ đang gõ cục bộ để phân biệt "trống" và "đã gõ 0"
 * (gõ "0" vẫn hiện "0"). Giá trị từ ngoài bằng emptyValue (vd hàng đã lưu = 0) → hiện trống.
 */
export function NumberInput({ value, onValueChange, emptyValue = 0, decimal = false, clearable = false, placeholder, className, ref: callerRef, ...rest }: Props) {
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
  const change = (raw: string) => {
    if (decimal) {
      setText(raw)
      onValueChange(read(raw))
      return
    }
    const digits = acceptIntText(text, raw)
    if (digits === null) return
    setText(digits ? fmtInt(Number(digits)) : '')
    onValueChange(read(digits))
  }
  const input = (innerRef?: React.Ref<HTMLInputElement>) => (
    <Input
      inputMode={decimal ? 'decimal' : 'numeric'}
      {...rest}
      ref={mergeRefs(callerRef, innerRef)}
      className={cn(clearable && 'pe-8', className)}
      type={decimal ? 'number' : 'text'}
      placeholder={placeholder ?? (decimal ? String(emptyValue) : fmtInt(emptyValue))}
      value={text}
      onChange={(e) => change(e.target.value)}
    />
  )
  if (!clearable) return input()
  return <InputClearButton show={text !== '' && !rest.disabled} onClear={() => change('')} render={input} />
}
