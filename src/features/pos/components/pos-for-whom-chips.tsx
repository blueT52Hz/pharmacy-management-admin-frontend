import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { DEFAULT_FOR_WHOM, HEALTH_FOR_WHOM_MAX } from '@/api/contract'
import { useForWhomLabels } from '@/api/hooks/use-health-records'
import { cn } from '@/lib/utils'
import { useCartStore } from '@/stores/cart-store'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { forWhomSupported, usePosHealthContext } from '../lib/use-pos-health-context'
import { PosForWhomInput } from './pos-for-whom-input'

const EMPTY: string[] = []
const MAX_CHIPS = 10

const chipClass = (selected: boolean) =>
  cn('inline-flex h-7 shrink-0 items-center gap-1 rounded-full border px-2.5 text-xs whitespace-nowrap transition-colors active:scale-95 disabled:opacity-50',
    selected ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-accent')

/**
 * Khai người "Mua cho" MỘT LẦN cho cả hoá đơn, rồi chọn thuốc cho họ: tạo chip xong chip đó được chọn sẵn,
 * chạm vào các dòng thuốc bên dưới để gán (chạm lại để bỏ). Chạm chip khác để đổi người, chạm lại chip đang chọn
 * để thôi gán. Gợi ý lấy từ nhãn đã lưu của khách đang chọn ("Bản thân" đầu). Bỏ chip thì các dòng gán chip đó
 * về không gắn nhãn.
 */
export function PosForWhomChips({ disabled }: { disabled?: boolean }) {
  const chips = useCartStore((s) => s.forWhomChips) ?? EMPTY
  const brush = useCartStore((s) => s.forWhomBrush)
  const lines = useCartStore((s) => s.lines)
  const patch = useCartStore((s) => s.patch)
  const updateLine = useCartStore((s) => s.updateLine)
  const { customerId, lookupPhone } = usePosHealthContext()
  const { data: labels } = useForWhomLabels(customerId, lookupPhone)
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')

  if (!forWhomSupported() || lines.length === 0) return null

  const has = (n: string) => chips.some((c) => c.toLowerCase() === n.toLowerCase())
  const add = (raw: string) => {
    const n = raw.trim().slice(0, HEALTH_FOR_WHOM_MAX)
    if (n && !has(n) && chips.length < MAX_CHIPS) patch({ forWhomChips: [...chips, n], forWhomBrush: n })
  }
  const remove = (name: string) => {
    patch({
      forWhomChips: chips.length > 1 ? chips.filter((c) => c !== name) : undefined,
      forWhomBrush: brush === name ? undefined : brush,
    })
    lines.forEach((l, i) => { if (l.forWhom === name) updateLine(i, { forWhom: undefined }) })
  }
  const suggestions = (labels && labels.length > 0 ? labels : [DEFAULT_FOR_WHOM]).filter((l) => !has(l))
  const full = chips.length >= MAX_CHIPS
  const submit = () => { add(text); setText('') }

  return (
    <div className='bg-card shrink-0 space-y-2 rounded-lg border px-3 py-2 shadow-sm'>
      <div className='flex flex-wrap items-center gap-1.5'>
        <span className='text-muted-foreground me-1 text-xs'>Mua cho</span>
        {chips.map((c) => {
          const n = lines.filter((l) => l.forWhom === c).length
          return (
            <span key={c} className={cn(chipClass(brush === c), 'pe-1')}>
              <button type='button' disabled={disabled} aria-pressed={brush === c}
                onClick={() => patch({ forWhomBrush: brush === c ? undefined : c })}>
                {c}{n > 0 && <span className='ms-1 opacity-80'>· {n}</span>}
              </button>
              <button type='button' disabled={disabled} aria-label={`Bỏ ${c}`} onClick={() => remove(c)}
                className='grid size-5 place-items-center rounded-full opacity-70 hover:opacity-100'>
                <X className='size-3' />
              </button>
            </span>
          )
        })}
        {!full && !adding && (
          <button type='button' disabled={disabled} onClick={() => setAdding(true)}
            className={cn(chipClass(false), 'border-dashed text-muted-foreground')}>
            <Plus className='size-3' /> Thêm người
          </button>
        )}
      </div>
      {brush && !adding && (
        <p className='text-primary text-xs'>Chạm vào thuốc bên dưới để gán / bỏ gán cho <b>{brush}</b></p>
      )}
      {adding && !full && (
        <div className='space-y-2'>
          <div className='flex items-center gap-2'>
            <input autoFocus value={text} maxLength={HEALTH_FOR_WHOM_MAX} placeholder='Tên người mua cho (Mẹ, Con trai...)'
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); submit() }
                if (e.key === 'Escape') { setText(''); setAdding(false) }
              }}
              className='focus:border-primary min-w-0 flex-1 border-b bg-transparent py-1 text-sm outline-none' />
            <button type='button' onClick={submit} disabled={!text.trim()}
              className='text-primary text-sm font-medium disabled:opacity-40'>Thêm</button>
            <button type='button' onClick={() => { setText(''); setAdding(false) }}
              className='text-muted-foreground text-sm'>Xong</button>
          </div>
          {suggestions.length > 0 && (
            <div className='flex flex-wrap items-center gap-1.5'>
              <span className='text-muted-foreground text-xs'>Gợi ý</span>
              {suggestions.map((s) => (
                <button key={s} type='button' onClick={() => add(s)} className={cn(chipClass(false), 'border-dashed')}>
                  <Plus className='size-3' /> {s}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * "Mua cho" của một dòng, gọn tối đa: đã gán thì chỉ một nhãn nhỏ (bấm × để bỏ), chưa gán thì một chữ "+ Mua cho"
 * mờ (bấm để chọn trong danh sách chip). Hoá đơn chưa tạo chip nào thì dùng ô gõ cũ.
 */
export function PosForWhomPicker({ value, onChange, disabled }: {
  value?: string
  onChange: (v?: string) => void
  disabled?: boolean
}) {
  const chips = useCartStore((s) => s.forWhomChips) ?? EMPTY
  const [open, setOpen] = useState(false)
  if (chips.length === 0) return <PosForWhomInput value={value} disabled={disabled} onChange={onChange} />
  if (value) {
    return (
      <span className='bg-primary/10 text-primary inline-flex h-6 items-center gap-0.5 rounded-full ps-2.5 pe-1 text-xs font-medium'>
        Mua cho: {value}
        <button type='button' disabled={disabled} aria-label='Bỏ người mua cho' onClick={() => onChange(undefined)}
          className='grid size-5 place-items-center rounded-full opacity-70 hover:opacity-100'>
          <X className='size-3' />
        </button>
      </span>
    )
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type='button' disabled={disabled}
          className='text-muted-foreground hover:text-foreground inline-flex h-6 items-center gap-1 text-xs disabled:opacity-50'>
          <Plus className='size-3' /> Mua cho
        </button>
      </PopoverTrigger>
      <PopoverContent align='start' className='flex w-auto max-w-64 flex-wrap gap-1.5 p-2'>
        {chips.map((c) => (
          <button key={c} type='button' className={chipClass(false)} onClick={() => { onChange(c); setOpen(false) }}>{c}</button>
        ))}
      </PopoverContent>
    </Popover>
  )
}
