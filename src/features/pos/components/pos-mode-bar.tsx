import { Clock, Zap } from 'lucide-react'
import { cn } from '@/lib/utils'
import { HelpTourButton } from '@/features/guided-tour'
import type { SaleMode } from '../lib/use-sale-mode'

const MODES: { value: SaleMode; label: string; icon: typeof Zap }[] = [
  { value: 'quick', label: 'Bán nhanh', icon: Zap },
  { value: 'normal', label: 'Bán thường', icon: Clock },
]

/** Thanh chế độ dưới đáy màn bán, giống KiotViet. */
export function PosModeBar({ mode, onChange }: { mode: SaleMode; onChange: (m: SaleMode) => void }) {
  return (
    <nav data-tour='pos-mode-bar' className='bg-card flex h-[60px] shrink-0 items-stretch gap-2 px-3 max-md:h-14 max-md:gap-1 max-md:px-2 max-md:pb-[env(safe-area-inset-bottom)]'>
      {MODES.map(({ value, label, icon: Icon }) => {
        const active = value === mode
        return (
          <button
            key={value}
            type='button'
            onClick={() => onChange(value)}
            className={cn(
              'flex items-center gap-2 border-t-[3px] px-4 text-sm font-medium whitespace-nowrap max-md:flex-1 max-md:justify-center max-md:gap-1.5 max-md:px-2',
              active ? 'border-primary text-primary' : 'text-foreground/80 hover:text-foreground border-transparent'
            )}
          >
            <span className={cn('grid size-[39px] place-items-center rounded-full max-md:size-8', active ? 'bg-primary/15' : 'bg-muted')}>
              {/* Chỉ tô đặc tia sét; tô đồng hồ sẽ thành chấm tròn mất kim. */}
              <Icon className='size-5' fill={active && Icon === Zap ? 'currentColor' : 'none'} strokeWidth={2.25} />
            </span>
            {label}
          </button>
        )
      })}
      <HelpTourButton className='ms-auto self-center' />
    </nav>
  )
}
