import { useState, type ReactNode } from 'react'
import { Check, ChevronDown, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

const MAX_TAGS = 3

type Option = { value: string; label: string }

/**
 * Ô chọn dạng tag (như k-multiselect của KiotViet): hiện tag đã chọn, bấm mở popover có ô tìm.
 * `children` thay danh sách mặc định (dùng cho cây nhóm hàng).
 */
export function FilterTagsTrigger({ options, value, onChange, placeholder, open, onOpenChange, children, contentClassName }: {
  options: Option[]
  value: string[]
  onChange: (next: string[] | undefined) => void
  placeholder: string
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
  /** Ghi đè kích thước popover (mặc định w-64). */
  contentClassName?: string
}) {
  const selected = value.map((v) => options.find((o) => o.value === v) ?? { value: v, label: v })
  const shown = selected.slice(0, MAX_TAGS)
  const remove = (v: string) => {
    const next = value.filter((x) => x !== v)
    onChange(next.length ? next : undefined)
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <div
          role='combobox'
          aria-label={placeholder}
          aria-expanded={open}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
              e.preventDefault()
              onOpenChange(true)
            }
          }}
          className='border-input dark:bg-input/30 focus-visible:border-ring focus-visible:ring-ring/50 flex min-h-8 w-full cursor-pointer flex-wrap items-center gap-1 rounded-md border bg-transparent px-2 py-1 text-sm shadow-xs outline-none focus-visible:ring-[3px]'
        >
          {selected.length === 0 && <span className='text-muted-foreground flex-1'>{placeholder}</span>}
          {shown.map((o) => (
            <Badge key={o.value} variant='secondary' className='max-w-full gap-1 rounded-sm px-1.5 font-normal'>
              <span className='truncate'>{o.label}</span>
              <span
                role='button'
                tabIndex={-1}
                aria-label={`Bỏ ${o.label}`}
                className='hover:text-destructive'
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); remove(o.value) }}
              >
                <X className='size-3' />
              </span>
            </Badge>
          ))}
          {selected.length > MAX_TAGS && (
            <Badge variant='outline' className='rounded-sm px-1.5 font-normal'>+{selected.length - MAX_TAGS}</Badge>
          )}
          <ChevronDown className='text-muted-foreground ms-auto size-4 shrink-0' />
        </div>
      </PopoverTrigger>
      <PopoverContent side='right' align='start' className={cn('w-64 p-0', contentClassName)}>
        {children}
      </PopoverContent>
    </Popover>
  )
}

/**
 * Chọn nhiều có tìm kiếm: NCC, Vị trí, Loại hàng, Dạng bào chế.
 * `single` (chế độ BE, BE chỉ nhận một giá trị): chọn mục khác thì thay mục cũ, bấm lại mục đang chọn thì bỏ.
 */
export function MultiSelectFilter({ options, value, onChange, placeholder, single }: {
  options: Option[]
  value: string[]
  onChange: (next: string[] | undefined) => void
  placeholder: string
  single?: boolean
}) {
  const [open, setOpen] = useState(false)
  const toggle = (v: string) => {
    if (single) {
      onChange(value.includes(v) ? undefined : [v])
      setOpen(false)
      return
    }
    const next = value.includes(v) ? value.filter((x) => x !== v) : [...value, v]
    onChange(next.length ? next : undefined)
  }

  return (
    <FilterTagsTrigger
      options={options}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      open={open}
      onOpenChange={setOpen}
    >
      <Command>
        <CommandInput placeholder='Tìm...' />
        <CommandList>
          <CommandEmpty>Không tìm thấy kết quả.</CommandEmpty>
          <CommandGroup>
            {options.map((o) => {
              const checked = value.includes(o.value)
              return (
                <CommandItem key={o.value} value={`${o.label}__${o.value}`} onSelect={() => toggle(o.value)}>
                  <Check className={cn('size-4', !checked && 'invisible')} />
                  {o.label}
                </CommandItem>
              )
            })}
          </CommandGroup>
        </CommandList>
      </Command>
    </FilterTagsTrigger>
  )
}
