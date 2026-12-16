import { useState } from 'react'
import { EllipsisVertical, Minus, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { forWhomSupported } from '../lib/use-pos-health-context'

/** Độ rộng các cột dòng giỏ, dùng chung cho dòng (cart-line-row) và header (CartLinesHeader). */
export const CART_COL = {
  stt: 'w-5',
  trash: 'w-[18px]',
  code: 'w-[140px]',
  forWhom: 'w-28 max-lg:w-24',
  // Điện thoại (< md): bỏ độ rộng cố định để dòng giỏ tự co, không tràn ngang.
  unit:'w-24 max-md:w-20',
  qty: 'w-28 max-md:w-auto',
  price: 'w-28 max-md:w-auto',
  amount: 'w-28 max-md:w-auto',
  actions: 'w-16',
} as const

/**
 * Header mini của giỏ: nhãn cột, chỉ cho Bán nhanh (một hàng/dòng, đủ cột). Bán thường mỗi dòng là thẻ 2 hàng tự
 * giải thích (SL · ĐVT × đơn giá, thành tiền ở góc phải) nên không cần header - header cũ chỉ khớp được hàng dưới.
 */
export function CartLinesHeader({ layout }: { layout: 'normal' | 'quick' }) {
  const h = 'shrink-0 truncate'
  return (
    // Bán thường trên điện thoại có tiêu đề bảng riêng ở CartPanel, nên ẩn tiêu đề nhiều cột này.
    <div className={cn('bg-background text-muted-foreground sticky top-0 z-10 rounded-md border px-[17px] py-1.5 text-xs font-medium', layout === 'normal' && 'max-md:hidden')}>
      <div className='flex items-center gap-4'>
        <span className={cn(h, CART_COL.stt)}>#</span>
        <span className={cn(h, CART_COL.trash)} />
        <span className={cn(h, CART_COL.code)}>Mã hàng</span>
        <span className='min-w-0 flex-1 truncate'>Tên hàng</span>
        {/* Bán nhanh trên điện thoại: ô "Mua cho" nằm dưới dòng nên không có cột. */}
        {forWhomSupported() && <span className={cn(h, CART_COL.forWhom, 'max-md:hidden')}>Mua cho</span>}
        <span className={cn(h, CART_COL.unit)}>ĐVT</span>
        <span className={cn(h, CART_COL.qty, 'text-center')}>Số lượng</span>
        <span className={cn(h, CART_COL.price, 'text-end')}>Đơn giá</span>
        <span className={cn(h, CART_COL.amount, 'text-end')}>Thành tiền</span>
        <span className={cn(h, CART_COL.actions)} />
      </div>
    </div>
  )
}

/**
 * Ô số lượng: − số + trong một khung cùng kiểu ô ĐVT, tồn là dòng phụ bên dưới.
 * Giữ chuỗi đang gõ ("2." hay rỗng) tách khỏi số trong giỏ: chỉ ghi khi > 0.
 */
export function PosQtyStepper({
  qty,
  stock,
  short,
  disabled,
  onChange,
}: {
  qty: number
  /** Tồn bán được theo đơn vị đang chọn; undefined = chưa tải được. */
  stock?: number
  /** Dòng đang thiếu hàng: tô đỏ khung và số tồn (chi tiết thiếu bao nhiêu do AllocationHint nói). */
  short?: boolean
  disabled?: boolean
  onChange: (qty: number) => void
}) {
  const [text, setText] = useState(String(qty))
  const [prev, setPrev] = useState(qty)
  if (qty !== prev) {
    setPrev(qty)
    if (Number(text) !== qty) setText(String(qty))
  }
  const step = (d: number) => qty + d > 0 && onChange(qty + d)

  return (
    <div className={cn('relative shrink-0', CART_COL.qty, stock !== undefined && 'max-md:mb-5')}>
      <div className={cn(
        'border-input bg-background focus-within:border-primary focus-within:ring-primary/30 flex h-8 items-center overflow-hidden rounded-md border focus-within:ring-2 max-md:h-9',
        short && 'border-destructive focus-within:border-destructive focus-within:ring-destructive/30'
      )}>
        <StepButton disabled={disabled || qty <= 1} onClick={() => step(-1)} label='Giảm 1'>
          <Minus className='size-3.5' />
        </StepButton>
        <input
          inputMode='decimal'
          aria-label='Số lượng'
          aria-invalid={short || undefined}
          disabled={disabled}
          value={text}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            setText(e.target.value)
            const n = Number(e.target.value.replace(',', '.'))
            if (Number.isFinite(n) && n > 0) onChange(n)
          }}
          onBlur={() => setText(String(qty))}
          className='h-full w-full min-w-0 bg-transparent text-center text-sm font-medium tabular-nums outline-none max-md:w-10 max-md:text-base'
        />
        <StepButton disabled={disabled} onClick={() => step(1)} label='Tăng 1'>
          <Plus className='size-3.5' />
        </StepButton>
      </div>
      {/* Đặt tuyệt đối để khung số lượng vẫn thẳng hàng với các ô khác; hàng chừa sẵn chỗ bên dưới. */}
      {stock !== undefined && (
        <span className={cn(
          'absolute inset-x-0 top-full mt-1 text-center text-xs leading-4 whitespace-nowrap tabular-nums',
          short ? 'text-destructive font-medium' : 'text-muted-foreground'
        )}>
          Tồn: {stock}
        </span>
      )}
    </div>
  )
}

function StepButton({ label, children, ...rest }: {
  label: string
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type='button'
      aria-label={label}
      className='text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:bg-accent grid h-full w-8 shrink-0 place-items-center outline-none disabled:pointer-events-none disabled:opacity-40'
      {...rest}
    >
      {children}
    </button>
  )
}

/** Nút ＋ (thêm dòng con cùng hàng) và ⋮ (Xem chi tiết) ở cuối dòng. */
export function PosLineActions({
  disabled,
  onAddSubLine,
  onDetail,
}: {
  disabled?: boolean
  onAddSubLine: () => void
  onDetail: () => void
}) {
  return (
    <div className={cn('flex shrink-0 items-center', CART_COL.actions)}>
      <Button type='button' variant='ghost' size='icon' className='size-8' disabled={disabled} onClick={onAddSubLine} aria-label='Thêm dòng'>
        <Plus className='size-5' />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type='button' variant='ghost' size='icon' className='size-8' aria-label='Thêm thao tác'>
            <EllipsisVertical className='size-5' />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end'>
          <DropdownMenuItem onClick={onDetail}>Xem chi tiết</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
