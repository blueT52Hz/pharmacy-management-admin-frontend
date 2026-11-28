import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/**
 * Ô hẹp cắt mất chữ → rê chuột vào ô hiện đủ tên ô, kèm nội dung đã gõ (xem hết không phải kéo con trỏ trong ô).
 * Bấm vào gõ thì Radix tự ẩn. Bọc bằng div để dùng được cả với ô disabled / DateInput (không nhận ref, không bắn pointer).
 */
export function FieldHint({ label, caption, value, onlyWithValue, className, children }: {
  label: string
  /** Nhãn hiện sẵn phía trên ô (placeholder mất khi đã gõ). Bỏ trống nếu ô đã có nhãn riêng. */
  caption?: string
  value?: string
  /** true = ô trống thì không hiện tooltip (form thuốc: nhãn đã có sẵn trên ô). */
  onlyWithValue?: boolean
  className?: string
  children: ReactNode
}) {
  const hasValue = !!value?.trim()
  // Luôn bọc cùng một cây (không đổi wrapper theo giá trị) để ô đang gõ không bị mất focus.
  // Chỉ mở khi rê chuột (không mở khi focus bằng bàn phím); bấm/focus/gõ thì đóng.
  const [open, setOpen] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const close = () => {
    clearTimeout(timer.current)
    setOpen(false)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <Tooltip open={open && (hasValue || !onlyWithValue)} onOpenChange={(o) => !o && close()}>
      <TooltipTrigger asChild>
        <div
          className={className}
          onPointerEnter={(e) => {
            if (e.pointerType === 'touch') return
            clearTimeout(timer.current)
            timer.current = setTimeout(() => setOpen(true), 200)
          }}
          onPointerLeave={close}
          onPointerDown={close}
          onFocusCapture={close}
          onKeyDownCapture={close}
        >
          {caption && <span className='text-muted-foreground mb-0.5 block truncate text-xs'>{caption}</span>}
          {children}
        </div>
      </TooltipTrigger>
      <TooltipContent side='top' className='max-w-xs'>
        <p className={hasValue ? 'font-semibold' : undefined}>{label}</p>
        {hasValue && <p className='break-words whitespace-pre-wrap'>{value}</p>}
      </TooltipContent>
    </Tooltip>
  )
}
