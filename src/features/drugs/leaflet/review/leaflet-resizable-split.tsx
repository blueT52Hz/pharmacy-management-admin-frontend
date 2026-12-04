import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

const MIN_RATIO = 0.2
const MAX_RATIO = 0.8
const KEY_STEP = 0.02

const clamp = (ratio: number) => Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio))

type Props = {
  start: ReactNode
  end: ReactNode
  /** Tên thanh chia cho trình đọc màn hình. */
  label: string
  defaultRatio?: number
  className?: string
  /** Class cho cả hai bên khi xếp dọc (màn hẹp). */
  paneClassName?: string
  dividerClassName?: string
}

/**
 * Hai bên có thanh chia kéo được (chuột, chạm, mũi tên trái / phải; bấm đúp để về mặc định). Dưới `lg` xếp dọc và ẩn
 * thanh chia.
 */
export function LeafletResizableSplit({
  start, end, label, defaultRatio = 0.5, className, paneClassName, dividerClassName,
}: Props) {
  const container = useRef<HTMLDivElement>(null)
  const [ratio, setRatio] = useState(defaultRatio)
  const [dragging, setDragging] = useState(false)

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragging(true)
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const box = container.current?.getBoundingClientRect()
    if (!dragging || !box?.width) return
    setRatio(clamp((e.clientX - box.left) / box.width))
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    setRatio((value) => clamp(value + (e.key === 'ArrowLeft' ? -KEY_STEP : KEY_STEP)))
  }

  return (
    <div
      ref={container}
      style={{ '--split': `${ratio * 100}%` } as CSSProperties}
      // Đang kéo: khung PDF (iframe) không được nuốt sự kiện chuột.
      className={cn('flex min-h-0 min-w-0 flex-col lg:flex-row', dragging && 'cursor-col-resize select-none [&_iframe]:pointer-events-none', className)}
    >
      <div className={cn('flex min-h-0 min-w-0 flex-col', paneClassName, 'lg:shrink-0 lg:grow-0 lg:basis-(--split)')}>{start}</div>
      <div
        role='separator'
        aria-orientation='vertical'
        aria-label={label}
        aria-valuemin={MIN_RATIO * 100}
        aria-valuemax={MAX_RATIO * 100}
        aria-valuenow={Math.round(ratio * 100)}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onLostPointerCapture={() => setDragging(false)}
        onKeyDown={onKeyDown}
        onDoubleClick={() => setRatio(defaultRatio)}
        className={cn('group hidden w-3 shrink-0 cursor-col-resize touch-none items-stretch justify-center outline-none lg:flex', dividerClassName)}
      >
        <span
          className={cn(
            'bg-border group-hover:bg-primary/60 group-focus-visible:bg-primary w-px transition-colors group-hover:w-0.5 group-focus-visible:w-0.5',
            dragging && 'bg-primary w-0.5'
          )}
        />
      </div>
      <div className={cn('flex min-h-0 min-w-0 flex-col', paneClassName, 'lg:flex-1')}>{end}</div>
    </div>
  )
}
