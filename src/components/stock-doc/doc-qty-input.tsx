import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'

/** Chuyển focus sang ô số lượng kế tiếp trong bảng (Enter như KiotViet). */
function focusNextQtyInput(current: HTMLInputElement) {
  const all = [...document.querySelectorAll<HTMLInputElement>('input[data-qty-input]')]
  const next = all[all.indexOf(current) + 1]
  next?.focus()
  next?.select()
}

type Props = {
  /** Định danh ô (lotId / drugId) — gắn vào data-qty-input để Enter nhảy ô và trang tìm ô focus. */
  inputKey: string
  value: string
  onChange: (next: string) => void
  ariaLabel: string
  placeholder?: string
  /** Rỗng = "chưa nhập": viền nét đứt + nền xanh nhạt để quét mắt là thấy (Kiểm kho). */
  emptyHint?: boolean
  /** Lỗi (vượt tồn…): viền đỏ. `title` hiện lý do khi rê chuột. */
  invalid?: boolean
  title?: string
  /** sm = h-8 (cùng hàng với Select size='sm', MoneyInput h-8), default = h-9. */
  size?: 'sm' | 'default'
  /** Ghi đè bố cục (mặc định `ms-auto w-28`), vd `w-full`. */
  className?: string
  /**
   * value "0" (mặc định của dòng, chưa ai gõ) → ô trống, placeholder hiện số mờ — gõ thẳng không phải xoá "0".
   * Người dùng tự gõ "0" thì vẫn hiện "0".
   */
  zeroAsEmpty?: boolean
  /** Gọi khi rời ô (blur, gồm cả Enter nhảy ô) — để caller chuẩn hoá giá trị đã gõ xong. */
  onCommit?: () => void
  /**
   * Chỉ chốt `onChange` khi rời ô. Dùng cho màn mà mỗi lần đổi giá trị làm dòng đổi tab/state: gõ "2" trong khi
   * định gõ "20" sẽ không bị đẩy sang tab khác giữa chừng.
   */
  commitOnBlur?: boolean
  /** Enter trong ô: gọi trước khi nhảy ô kế tiếp (màn kiểm kho dùng để chốt lô). */
  onEnter?: () => void
}

/**
 * Ô số lượng của chứng từ kho — chỗ thao tác nhiều nhất nên phải NHÌN RA NGAY:
 * luôn có viền + nền trắng; đang gõ = vòng sáng. Chỉ nhận chữ số.
 */
export function DocQtyInput({
  inputKey,
  value,
  onChange,
  ariaLabel,
  placeholder = 'Nhập SL',
  emptyHint = true,
  invalid,
  title,
  size = 'default',
  className,
  zeroAsEmpty,
  onCommit,
  commitOnBlur = false,
  onEnter,
}: Props) {
  // Đang gõ: chữ số thô; rời ô: "1.500" khớp các cột số bên cạnh.
  const [focused, setFocused] = useState(false)
  // Chữ người dùng gõ gần nhất — phân biệt "0 mặc định" (ẩn) với "0 tự gõ" (hiện).
  const [typed, setTyped] = useState<string | null>(null)
  // commitOnBlur: giữ số đang gõ ở đây, chưa đẩy lên cha cho tới khi rời ô.
  const [draft, setDraft] = useState(value)
  useEffect(() => {
    if (!focused) setDraft(value)
  }, [value, focused])

  const current = commitOnBlur ? draft : value
  const raw = zeroAsEmpty && current === '0' && typed !== '0' ? '' : current
  const shown = focused || raw === '' ? raw : Number(raw).toLocaleString('vi-VN')
  return (
    <Input
      inputMode='numeric'
      aria-label={ariaLabel}
      aria-invalid={invalid || undefined}
      title={title}
      data-qty-input={inputKey}
      className={cn(
        'ms-auto w-28 border-muted-foreground/40 bg-background pe-2.5 text-end font-semibold tabular-nums shadow-xs',
        size === 'sm' ? 'h-8 text-sm' : 'h-9 text-base',
        'hover:border-primary/70 focus-visible:border-primary focus-visible:ring-primary/25 focus-visible:ring-[3px]',
        'placeholder:text-sky-700/60 placeholder:text-sm placeholder:font-normal dark:placeholder:text-sky-300/60',
        emptyHint && raw === '' && 'border-dashed border-sky-500/70 bg-sky-50 dark:bg-sky-500/10',
        invalid && 'border-destructive bg-destructive/5 focus-visible:border-destructive focus-visible:ring-destructive/25',
        className
      )}
      placeholder={placeholder}
      value={shown}
      onChange={(e) => {
        const next = e.target.value.replace(/\D/g, '')
        setTyped(next)
        if (commitOnBlur) setDraft(next)
        else onChange(next)
      }}
      onFocus={(e) => {
        setFocused(true)
        if (commitOnBlur) setDraft(value)
        // Chọn hết sau khi React đổi "1.500" → "1500".
        const el = e.currentTarget
        requestAnimationFrame(() => el.select())
      }}
      onBlur={() => {
        setFocused(false)
        if (commitOnBlur && draft !== value) onChange(draft)
        onCommit?.()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          // commitOnBlur: chốt giá trị đang gõ trước khi báo Enter, để dòng được phân loại ngay.
          if (commitOnBlur && draft !== value) onChange(draft)
          onEnter?.()
          focusNextQtyInput(e.currentTarget)
        }
      }}
    />
  )
}
