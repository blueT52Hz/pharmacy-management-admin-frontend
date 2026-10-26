import { useState } from 'react'
import { useCartStore } from '@/stores/cart-store'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { posMoney } from '../lib/pos-format'
import { PosDiscountModeToggle, type DiscountMode } from './pos-discount-mode-toggle'
import { PosMoneyInput } from './pos-money-input'

type Props = {
  /** Số tiền giảm thực tế (đã quy đổi nếu đang giảm theo %). */
  discount: number
  discountPct?: number
  disabled?: boolean
}

/** Ô "Giảm giá" hoá đơn: bấm vào mở popup nhập số tiền hoặc % (VND | %) như KiotViet. */
export function PosOrderDiscountPopover({ discount, discountPct, disabled }: Props) {
  const patch = useCartStore((s) => s.patch)
  const [mode, setMode] = useState<DiscountMode>(discountPct !== undefined ? 'pct' : 'vnd')

  return (
    <Popover>
      <PopoverTrigger asChild disabled={disabled}>
        <button type='button' className='hover:border-primary w-36 border-b py-1 text-end tabular-nums'>
          {posMoney(discount)}
          {discountPct !== undefined && <span className='text-muted-foreground ms-1 text-xs'>({discountPct}%)</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent align='end' className='w-72'>
        <div className='flex items-center gap-3 text-sm'>
          <span className='shrink-0'>Giảm giá</span>
          {mode === 'vnd' ? (
            <PosMoneyInput autoFocus aria-label='Giảm giá hoá đơn' value={discount}
              onValueChange={(v) => patch({ discount: v, discountPct: undefined })} />
          ) : (
            <PosMoneyInput autoFocus aria-label='Giảm giá hoá đơn (%)' value={discountPct ?? 0}
              onValueChange={(v) => patch({ discountPct: Math.min(v, 100) })} />
          )}
          <PosDiscountModeToggle
            mode={mode}
            onChange={(m) => {
              setMode(m)
              // Đổi kiểu nhập thì bắt đầu lại từ 0 cho khỏi hiểu nhầm số cũ.
              patch({ discount: 0, discountPct: m === 'pct' ? 0 : undefined })
            }}
          />
        </div>
      </PopoverContent>
    </Popover>
  )
}
