import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'

/** Chuyển focus sang ô đếm kế tiếp trong bảng (Enter như KiotViet). */
function focusNextLotInput(current: HTMLInputElement) {
  const all = [...document.querySelectorAll<HTMLInputElement>('input[data-lot-input]')]
  const next = all[all.indexOf(current) + 1]
  next?.focus()
  next?.select()
}

/**
 * Ô "Thực tế" của một lô: trông như chữ trong bảng, rê chuột/đang gõ mới hiện viền
 * (cùng kiểu ô giá ở Thiết lập giá). Chỉ nhận chữ số; rỗng = chưa đếm.
 */
export function CountQtyInput({ lotId, value, onChange }: {
  lotId: string
  value: string
  onChange: (next: string) => void
}) {
  return (
    <Input
      inputMode='numeric'
      aria-label='Số lượng thực tế'
      data-lot-input={lotId}
      className={cn(
        '-me-2 ms-auto h-8 w-24 border-transparent bg-transparent pe-2 text-end font-medium tabular-nums shadow-none dark:bg-transparent',
        'hover:border-input hover:bg-background focus-visible:bg-background',
        'placeholder:text-muted-foreground/50 placeholder:font-normal',
        // Chưa đếm: gạch chân mờ để thấy còn ô phải nhập.
        value === '' && 'border-b-border'
      )}
      placeholder='Nhập SL'
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
      onFocus={(e) => e.currentTarget.select()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          focusNextLotInput(e.currentTarget)
        }
      }}
    />
  )
}
