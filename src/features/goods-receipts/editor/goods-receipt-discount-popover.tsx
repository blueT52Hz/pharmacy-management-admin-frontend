import { useState, type ReactNode } from 'react'
import { toVnd, type AmountValueType } from '@/lib/goods-receipt-amounts'
import { cn } from '@/lib/utils'
import { BeMissingNote } from '@/components/be-missing'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { MoneyInput } from '@/features/suppliers/components/amount-input'

const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * Popover "Giảm giá" như KiotViet: ô số + VND | %. Dùng cho giảm giá dòng (base = đơn giá)
 * và giảm giá phiếu (base = tổng tiền hàng). Vượt base → kẹp về base, chữ đỏ nhỏ.
 * Bản nháp (loại + số) giữ cục bộ khi đang mở, chỉ khởi tạo từ props lúc mở — không đồng bộ lại
 * khi gõ (tránh giá trị % bị dựng lại từ số VND đã làm tròn).
 */
export function DiscountPopover({ title = 'Giảm giá', valueType, value, base, max = base, ariaLabel, disabled, lockPct, onChange, children }: {
  /** Tiêu đề popover; popup chi phí dùng "Mức chi mới". */
  title?: string
  valueType: AmountValueType
  value: number
  /** Cơ sở quy đổi VND ↔ %. */
  base: number
  /** Trần khi nhập VND (mặc định = base); chi phí nhập truyền Infinity. */
  max?: number
  ariaLabel: string
  disabled?: boolean
  /** Chế độ BE: BE chỉ nhận VND → nút % khoá + ghi chú. */
  lockPct?: boolean
  onChange: (valueType: AmountValueType, value: number) => void
  children: ReactNode
}) {
  const [type, setType] = useState<AmountValueType>(valueType)
  const [num, setNum] = useState(value)
  const [pctText, setPctText] = useState(String(value || ''))
  const [clamped, setClamped] = useState(false)

  const apply = (t: AmountValueType, v: number) => {
    const cap = t === 'pct' ? 100 : max
    const next = Math.max(0, Math.min(v, cap))
    setClamped(v > cap)
    setType(t)
    setNum(next)
    onChange(t, next)
    return next
  }
  const switchType = (t: AmountValueType) => {
    if (t === type) return
    const v = t === 'pct' ? (base > 0 ? round2((num / base) * 100) : 0) : toVnd('pct', num, base)
    setPctText(t === 'pct' && v ? String(v) : '')
    apply(t, v)
  }
  const onOpen = (open: boolean) => {
    if (!open) return setClamped(false)
    setType(valueType)
    setNum(value)
    setPctText(valueType === 'pct' && value ? String(value) : '')
  }

  if (disabled) return <>{children}</>
  return (
    <Popover onOpenChange={onOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align='end' className='w-64 space-y-2 p-3'>
        <p className='text-sm font-medium'>{title}</p>
        <div className='flex gap-2'>
          {type === 'vnd' ? (
            <MoneyInput className='h-8 flex-1 text-end' aria-label={ariaLabel} value={num || undefined}
              onChange={(v) => apply('vnd', v ?? 0)} />
          ) : (
            <Input type='number' inputMode='decimal' step='0.01' min={0} max={100} className='h-8 flex-1 text-end'
              aria-label={ariaLabel} value={pctText}
              onChange={(e) => {
                const n = Number(e.target.value || 0)
                const next = apply('pct', Number.isFinite(n) ? n : 0)
                setPctText(n > 100 ? String(next) : e.target.value)
              }} />
          )}
          <div className='flex overflow-hidden rounded-md border text-xs'>
            {(['vnd', 'pct'] as const).map((t) => (
              <button key={t} type='button' disabled={lockPct && t === 'pct'}
                title={lockPct && t === 'pct' ? 'BE chỉ nhận giảm giá theo VND' : undefined}
                className={cn('px-2 disabled:cursor-not-allowed', t === type ? 'bg-primary text-primary-foreground' : 'hover:bg-muted', lockPct && t === 'pct' && 'text-destructive line-through')}
                onClick={() => switchType(t)}>
                {t === 'vnd' ? 'VND' : '%'}
              </button>
            ))}
          </div>
        </div>
        {lockPct && <BeMissingNote />}
        {type === 'pct' && <p className='text-muted-foreground text-xs'>= {toVnd('pct', num, base).toLocaleString('vi-VN')}</p>}
        {clamped && <p className='text-destructive text-xs'>Không vượt quá {type === 'pct' ? '100%' : max.toLocaleString('vi-VN')}</p>}
      </PopoverContent>
    </Popover>
  )
}
