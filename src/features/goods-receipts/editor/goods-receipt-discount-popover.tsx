import { useState, type ReactNode } from 'react'
import { toVnd, type AmountValueType } from '@/lib/goods-receipt-amounts'
import { cn } from '@/lib/utils'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { MoneyInput } from '@/features/suppliers/components/amount-input'

/**
 * Popover "Giảm giá" như KiotViet: ô số + VND | %. Dùng cho giảm giá dòng (base = đơn giá)
 * và giảm giá phiếu (base = tổng tiền hàng). Vượt base → kẹp về base, chữ đỏ nhỏ.
 */
export function DiscountPopover({ title = 'Giảm giá', valueType, value, base, ariaLabel, disabled, onChange, children }: {
  /** Tiêu đề popover; popup chi phí dùng "Mức chi mới". */
  title?: string
  valueType: AmountValueType
  value: number
  base: number
  ariaLabel: string
  disabled?: boolean
  onChange: (valueType: AmountValueType, value: number) => void
  children: ReactNode
}) {
  const [clamped, setClamped] = useState(false)
  const apply = (t: AmountValueType, v: number) => {
    const max = t === 'pct' ? 100 : base
    setClamped(v > max)
    onChange(t, Math.min(v, max))
  }
  if (disabled) return <>{children}</>
  return (
    <Popover onOpenChange={() => setClamped(false)}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align='end' className='w-64 space-y-2 p-3'>
        <p className='text-sm font-medium'>{title}</p>
        <div className='flex gap-2'>
          <MoneyInput className='h-8 flex-1 text-end' aria-label={ariaLabel} value={value || undefined}
            onChange={(v) => apply(valueType, v ?? 0)} />
          <div className='flex overflow-hidden rounded-md border text-xs'>
            {(['vnd', 'pct'] as const).map((t) => (
              <button key={t} type='button' className={cn('px-2', t === valueType ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}
                onClick={() => apply(t, 0)}>
                {t === 'vnd' ? 'VND' : '%'}
              </button>
            ))}
          </div>
        </div>
        {valueType === 'pct' && <p className='text-muted-foreground text-xs'>= {toVnd('pct', value, base).toLocaleString('vi-VN')}</p>}
        {clamped && <p className='text-destructive text-xs'>Không vượt quá {valueType === 'pct' ? '100%' : base.toLocaleString('vi-VN')}</p>}
      </PopoverContent>
    </Popover>
  )
}
