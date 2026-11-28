import { useId, useRef, type KeyboardEvent } from 'react'
import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

const STARS = [1, 2, 3, 4, 5] as const

/**
 * Chọn 1-5 sao (nhóm radio): bấm chuột, hoặc mũi tên trái/phải (lên/xuống) khi đang ở nhóm sao. `value = 0` là chưa chọn.
 */
export function StarRatingInput({ value, onChange, error, label = 'Chấm điểm kết quả đọc ảnh', required }: {
  value: number
  onChange: (value: number) => void
  error?: string
  label?: string
  required?: boolean
}) {
  const labelId = useId()
  const errorId = useId()
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  const select = (next: number) => {
    const clamped = Math.min(5, Math.max(1, next))
    onChange(clamped)
    buttons.current[clamped - 1]?.focus()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') select(value + 1)
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') select(value - 1)
    else return
    e.preventDefault()
  }

  return (
    <div className='space-y-1'>
      <div className='flex items-center gap-2'>
        <span id={labelId} className='text-sm'>{label}{required && ' *'}</span>
        <div
          role='radiogroup'
          aria-labelledby={labelId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className='flex items-center'
          onKeyDown={onKeyDown}
        >
          {STARS.map((n) => (
            <button
              key={n}
              ref={(el) => { buttons.current[n - 1] = el }}
              type='button'
              role='radio'
              aria-checked={value === n}
              aria-label={`${n} sao`}
              // Chỉ một sao nhận Tab (sao đang chọn, chưa chọn thì sao đầu); trong nhóm đi bằng mũi tên.
              tabIndex={(value || 1) === n ? 0 : -1}
              onClick={() => onChange(n)}
              className='focus-visible:ring-ring/50 rounded-sm p-0.5 outline-none focus-visible:ring-[3px]'
            >
              <Star
                className={cn('size-5', n <= value ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground')}
              />
            </button>
          ))}
        </div>
      </div>
      {error && <p id={errorId} className='text-destructive text-xs'>{error}</p>}
    </div>
  )
}
