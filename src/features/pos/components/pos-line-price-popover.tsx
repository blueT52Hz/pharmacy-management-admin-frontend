import { useState } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { posMoney } from '../lib/pos-format'
import { PosDiscountModeToggle, type DiscountMode } from './pos-discount-mode-toggle'
import { PosMoneyInput } from './pos-money-input'


type Props = {
  /** Giá chung của đơn vị. */
  listPrice: number
  /** Giá bán hiện tại của dòng. */
  price: number
  disabled?: boolean
  /** undefined = về đúng giá chung (bỏ sửa giá). */
  onChange: (salePrice: number | undefined) => void
}

/**
 * Bấm đơn giá trên dòng → popup Đơn giá / Giảm giá (VND|%) / Giá bán như KiotViet.
 * Lưu vào dòng một con số duy nhất: giá bán. Giảm giá chỉ là cách nhập khác.
 */
export function PosLinePricePopover({ listPrice, price, disabled, onChange }: Props) {
  const [mode, setMode] = useState<DiscountMode>('vnd')
  const discount = Math.max(0, listPrice - price)
  // Ô tiền chỉ nhận số nguyên → % làm tròn đơn vị.
  const pct = listPrice > 0 ? Math.round((discount / listPrice) * 100) : 0
  const setPrice = (v: number) => onChange(v === listPrice ? undefined : Math.max(0, v))

  return (
    <Popover>
      <PopoverTrigger asChild disabled={disabled}>
        <button
          type='button'
          className='hover:border-primary flex w-28 shrink-0 flex-col items-end border-b text-sm tabular-nums disabled:cursor-not-allowed'
        >
          {/* Có giảm tay: giá niêm yết gạch ngang phía trên giá đã giảm. */}
          {discount > 0 && <span className='text-muted-foreground text-xs leading-tight line-through'>{posMoney(listPrice)}</span>}
          {posMoney(price)}
        </button>
      </PopoverTrigger>
      <PopoverContent align='end' className='w-80 space-y-3'>
        <Row label='Đơn giá'>
          <span className='block border-b py-1 text-end tabular-nums'>{posMoney(listPrice)}</span>
        </Row>
        <Row label='Giảm giá'>
          <div className='flex items-center gap-2'>
            {mode === 'vnd' ? (
              <PosMoneyInput aria-label='Giảm giá dòng' value={discount} onValueChange={(d) => setPrice(listPrice - Math.min(d, listPrice))} />
            ) : (
              <PosMoneyInput
                aria-label='Giảm giá dòng (%)'
                value={pct}
                onValueChange={(p) => setPrice(Math.round(listPrice * (1 - Math.min(p, 100) / 100)))}
              />
            )}
            <PosDiscountModeToggle mode={mode} onChange={setMode} />
          </div>
        </Row>
        <Row label='Giá bán'>
          <PosMoneyInput aria-label='Giá bán' autoFocus value={price} onValueChange={setPrice} />
        </Row>
      </PopoverContent>
    </Popover>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className='grid grid-cols-[5rem_1fr] items-center gap-3 text-sm'>
      <span>{label}</span>
      {children}
    </div>
  )
}
