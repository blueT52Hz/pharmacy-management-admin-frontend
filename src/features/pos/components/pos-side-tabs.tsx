import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Props<T extends string> = {
  tabs: readonly (readonly [T, string])[]
  value: T
  onChange: (value: T) => void
  /** Phần phụ nằm cuối hàng tab (vd ô Bảng giá). */
  trailing?: ReactNode
}

/** Hàng tab đầu cột phải màn bán hàng. */
export function PosSideTabs<T extends string>({ tabs, value, onChange, trailing }: Props<T>) {
  return (
    <div className='mb-4 flex shrink-0 items-center gap-3 border-b max-md:mb-2'>
      <div role='tablist' className='flex gap-5'>
        {tabs.map(([tab, label]) => (
          <button
            key={tab}
            type='button'
            role='tab'
            aria-selected={value === tab}
            onClick={() => onChange(tab)}
            className={cn(
              '-mb-px border-b-2 pb-2.5 pt-1 text-sm font-medium transition-colors',
              value === tab
                ? 'border-primary text-primary'
                : 'text-muted-foreground hover:text-foreground border-transparent'
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {trailing && <div className='ms-auto pb-2'>{trailing}</div>}
    </div>
  )
}
