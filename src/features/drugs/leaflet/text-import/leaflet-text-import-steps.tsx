import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

const STEPS = ['Chọn file', 'Kiểm tra trước', 'Nhập']

/** Thanh 3 bước nhỏ: bước hiện tại tô màu primary, bước đã xong có dấu tích. `current` từ 0 đến 3 (3 = xong hết). */
export function LeafletTextImportSteps({ current }: { current: number }) {
  return (
    <ol className='flex items-center gap-2 text-xs' aria-label='Các bước nhập'>
      {STEPS.map((label, i) => {
        const finished = i < current
        const active = i === current
        return (
          <li key={label} className='flex items-center gap-2' aria-current={active ? 'step' : undefined}>
            {i > 0 && <span className={cn('h-px w-6 sm:w-10', finished || active ? 'bg-primary' : 'bg-border')} aria-hidden />}
            <span
              className={cn(
                'flex size-5 items-center justify-center rounded-full border text-[11px] font-medium',
                finished && 'border-primary bg-primary text-primary-foreground',
                active && 'border-primary text-primary bg-primary/10',
                !finished && !active && 'text-muted-foreground',
              )}
            >
              {finished ? <Check className='size-3' aria-hidden /> : i + 1}
            </span>
            <span className={cn(active ? 'text-foreground font-medium' : 'text-muted-foreground')}>{label}</span>
          </li>
        )
      })}
    </ol>
  )
}
