import { useState } from 'react'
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
 * Ô "Thực tế" của một lô — chỗ người đếm thao tác nhiều nhất nên phải NHÌN RA NGAY:
 * luôn có viền + nền trắng; chưa đếm = viền nét đứt xanh + nền xanh nhạt; đang gõ = vòng sáng.
 * Chỉ nhận chữ số; rỗng = chưa đếm.
 */
export function CountQtyInput({ lotId, value, onChange }: {
  lotId: string
  value: string
  onChange: (next: string) => void
}) {
  // Đang gõ: chữ số thô; rời ô: "1.500" khớp các cột Tồn kho / SL lệch bên cạnh.
  const [focused, setFocused] = useState(false)
  const shown = focused || value === '' ? value : Number(value).toLocaleString('vi-VN')
  return (
    <Input
      inputMode='numeric'
      aria-label='Số lượng thực tế'
      data-lot-input={lotId}
      className={cn(
        'ms-auto h-9 w-28 border-muted-foreground/40 bg-background pe-2.5 text-end text-base font-semibold tabular-nums shadow-xs',
        'hover:border-primary/70 focus-visible:border-primary focus-visible:ring-primary/25 focus-visible:ring-[3px]',
        'placeholder:text-sky-700/60 placeholder:text-sm placeholder:font-normal dark:placeholder:text-sky-300/60',
        // Chưa đếm: viền nét đứt + nền xanh nhạt — quét mắt là thấy còn ô phải nhập.
        value === '' && 'border-dashed border-sky-500/70 bg-sky-50 dark:bg-sky-500/10'
      )}
      placeholder='Nhập SL'
      value={shown}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
      onFocus={(e) => {
        setFocused(true)
        // Chọn hết sau khi React đổi "1.500" → "1500".
        const el = e.currentTarget
        requestAnimationFrame(() => el.select())
      }}
      onBlur={() => setFocused(false)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          focusNextLotInput(e.currentTarget)
        }
      }}
    />
  )
}
