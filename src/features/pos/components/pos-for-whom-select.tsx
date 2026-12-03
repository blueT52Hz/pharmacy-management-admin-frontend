import { useState } from 'react'
import { Check, ChevronDown, Plus, X } from 'lucide-react'
import { HEALTH_FOR_WHOM_MAX } from '@/api/contract'
import { cn } from '@/lib/utils'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useForWhomPeople } from '../lib/use-for-whom-people'

type Props = {
  value?: string
  onChange: (v?: string) => void
  disabled?: boolean
  className?: string
}

const ITEM = 'hover:bg-accent focus-visible:bg-accent flex h-9 min-w-0 flex-1 items-center gap-2.5 rounded-sm px-2.5 text-start text-sm outline-none'
const DOT = 'size-2 shrink-0 rounded-full'

/** Ô chọn "Mua cho" của một dòng thuốc; thêm người mới ngay trong danh sách, dùng chung cho cả hoá đơn. */
export function PosForWhomSelect({ value, onChange, disabled, className }: Props) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const { people, suggestions, full, colorOf, add, remove } = useForWhomPeople()

  const pick = (name?: string) => {
    onChange(name)
    setText('')
    setOpen(false)
  }
  const addAndPick = (raw: string) => {
    const name = add(raw)
    if (name) pick(name)
  }

  return (
    <Popover open={open} onOpenChange={(v) => { setOpen(v); if (!v) setText('') }}>
      <PopoverTrigger asChild>
        <button type='button' disabled={disabled} aria-label={`Mua cho: ${value ?? 'chưa gán'}`} title={value}
          className={cn('border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 data-[state=open]:border-ring data-[state=open]:ring-ring/50 flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-2 text-xs outline-none focus-visible:ring-[3px] data-[state=open]:ring-[3px] disabled:opacity-50', className)}>
          {value && <span className={cn(DOT, colorOf(value))} />}
          <span className={cn('truncate', !value && 'text-muted-foreground')}>{value ?? 'Chưa gán'}</span>
          <ChevronDown className='text-muted-foreground ms-auto size-3.5 shrink-0' />
        </button>
      </PopoverTrigger>
      <PopoverContent align='start' className='w-60 p-1'>
        <div className='max-h-64 overflow-y-auto'>
          <div className='flex'>
            <button type='button' className={cn(ITEM, !value && 'bg-accent/60')} onClick={() => pick(undefined)}>
              <span className={cn(DOT, 'border-muted-foreground/50 border')} />
              Chưa gán
              {!value && <Check className='text-primary ms-auto size-4' />}
            </button>
          </div>
          {people.map((p) => (
            <div key={p} className='flex items-center'>
              <button type='button' className={cn(ITEM, value === p && 'bg-accent/60 font-medium')} onClick={() => pick(p)}>
                <span className={cn(DOT, colorOf(p))} />
                <span className='truncate'>{p}</span>
                {value === p && <Check className='text-primary ms-auto size-4 shrink-0' />}
              </button>
              <button type='button' aria-label={`Bỏ ${p} khỏi hoá đơn`} title='Bỏ khỏi hoá đơn' onClick={() => remove(p)}
                className='text-muted-foreground hover:text-destructive focus-visible:bg-accent grid size-8 shrink-0 place-items-center rounded-sm outline-none'>
                <X className='size-3.5' />
              </button>
            </div>
          ))}
          {suggestions.map((s) => (
            <div key={s} className='flex'>
              <button type='button' className={cn(ITEM, 'text-muted-foreground')} onClick={() => addAndPick(s)}>
                <Plus className='-mx-0.5 size-3 shrink-0' />
                <span className='truncate'>{s}</span>
              </button>
            </div>
          ))}
        </div>
        {!full && (
          <form className='mt-1 flex items-center gap-1 border-t px-1 pt-2 pb-1'
            onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); addAndPick(text) }}>
            <input value={text} maxLength={HEALTH_FOR_WHOM_MAX} placeholder='Thêm người mới...'
              aria-label='Tên người mua cho mới' onChange={(e) => setText(e.target.value)}
              className='border-input placeholder:text-muted-foreground focus:border-ring h-8 min-w-0 flex-1 rounded-md border bg-transparent px-2.5 text-sm outline-none' />
            {text.trim() && (
              <button type='submit' className='bg-primary text-primary-foreground h-8 shrink-0 rounded-md px-3 text-sm font-medium'>Thêm</button>
            )}
          </form>
        )}
      </PopoverContent>
    </Popover>
  )
}
