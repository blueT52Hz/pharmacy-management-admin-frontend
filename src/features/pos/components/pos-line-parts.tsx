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

/**
 * Ô số lượng gạch chân kiểu KiotViet; nút − + chỉ hiện khi dòng đang chọn.
 * Giữ chuỗi đang gõ ("2." hay rỗng) tách khỏi số trong giỏ: chỉ ghi khi > 0.
 */
export function PosQtyStepper({
  qty,
  showSteppers,
  disabled,
  onChange,
}: {
  qty: number
  showSteppers: boolean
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
    <div className='flex shrink-0 items-center gap-1'>
      <StepButton hidden={!showSteppers} disabled={disabled || qty <= 1} onClick={() => step(-1)} label='Giảm 1'>
        <Minus className='size-3.5' />
      </StepButton>
      <input
        inputMode='decimal'
        aria-label='Số lượng'
        disabled={disabled}
        value={text}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          setText(e.target.value)
          const n = Number(e.target.value.replace(',', '.'))
          if (Number.isFinite(n) && n > 0) onChange(n)
        }}
        onBlur={() => setText(String(qty))}
        className='focus:border-primary w-14 border-b bg-transparent text-center text-sm tabular-nums outline-none'
      />
      <StepButton hidden={!showSteppers} disabled={disabled} onClick={() => step(1)} label='Tăng 1'>
        <Plus className='size-3.5' />
      </StepButton>
    </div>
  )
}

function StepButton({ hidden, label, children, ...rest }: {
  hidden: boolean
  label: string
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type='button'
      aria-label={label}
      tabIndex={hidden ? -1 : 0}
      className={cn(
        'bg-muted hover:bg-accent grid size-6 place-items-center rounded-full disabled:opacity-40',
        hidden && 'invisible'
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

/** Nút ＋ (thêm dòng con cùng hàng) và ⋮ (Ghi chú / Xem chi tiết) ở cuối dòng. */
export function PosLineActions({
  disabled,
  onAddSubLine,
  onNote,
  onDetail,
}: {
  disabled?: boolean
  onAddSubLine: () => void
  onNote: () => void
  onDetail: () => void
}) {
  return (
    <div className='flex shrink-0 items-center'>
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
          <DropdownMenuItem disabled={disabled} onClick={onNote}>Ghi chú</DropdownMenuItem>
          <DropdownMenuItem onClick={onDetail}>Xem chi tiết</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
