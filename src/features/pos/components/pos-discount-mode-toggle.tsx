import { cn } from '@/lib/utils'

export type DiscountMode = 'vnd' | 'pct'

/** Cặp nút "VND | %" của KiotViet cạnh ô giảm giá. */
export function PosDiscountModeToggle({
  mode,
  onChange,
}: {
  mode: DiscountMode
  onChange: (m: DiscountMode) => void
}) {
  return (
    <div className='flex shrink-0 gap-1'>
      {(['vnd', 'pct'] as const).map((m) => (
        <button
          key={m}
          type='button'
          onClick={() => onChange(m)}
          className={cn(
            'h-7 min-w-9 rounded px-2 text-xs font-semibold',
            mode === m ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
          )}
        >
          {m === 'vnd' ? 'VND' : '%'}
        </button>
      ))}
    </div>
  )
}
