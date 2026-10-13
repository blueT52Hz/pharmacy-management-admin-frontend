import { useState, type ReactNode } from 'react'
import { Check, ChevronsUpDown, X } from 'lucide-react'
import { containsVi } from '@/lib/text'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

export type DocOption = { value: string; label: string }

type Props = {
  options: DocOption[]
  value: string
  onChange: (value: string) => void
  placeholder: string
  ariaLabel: string
  emptyText?: string
  disabled?: boolean
  /** Có nút × để bỏ chọn (Người nhận không bắt buộc). */
  allowClear?: boolean
  /** Dòng cuối danh sách, vd "+ Thêm mới". Nhận hàm đóng popover. */
  footer?: (close: () => void) => ReactNode
}

/** Dropdown có ô tìm (tiếng Việt không dấu) như các ô chọn ở panel phải KiotViet. */
export function DocSearchSelect({ options, value, onChange, placeholder, ariaLabel, emptyText = 'Không có kết quả', disabled, allowClear, footer }: Props) {
  const [open, setOpen] = useState(false)
  const selected = options.find((o) => o.value === value)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className='relative'>
        <PopoverTrigger asChild>
          <Button
            type='button'
            variant='outline'
            role='combobox'
            aria-label={ariaLabel}
            disabled={disabled}
            className={cn('h-8 w-full justify-between px-2.5 font-normal', allowClear && selected && 'pe-8')}
          >
            <span className={cn('truncate', !selected && 'text-muted-foreground')}>{selected?.label ?? placeholder}</span>
            <ChevronsUpDown className='size-4 shrink-0 opacity-50' />
          </Button>
        </PopoverTrigger>
        {allowClear && selected && !disabled && (
          <button
            type='button'
            aria-label={`Bỏ chọn ${ariaLabel.toLowerCase()}`}
            className='text-muted-foreground hover:text-foreground absolute top-1/2 right-7 -translate-y-1/2'
            onClick={() => onChange('')}
          >
            <X className='size-3.5' />
          </button>
        )}
      </div>
      <PopoverContent className='w-(--radix-popover-trigger-width) min-w-56 p-0' align='start'>
        <Command filter={(v, search) => (containsVi(v, search) ? 1 : 0)}>
          <CommandInput placeholder='Tìm...' />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map((o) => (
                <CommandItem key={o.value} value={o.label} onSelect={() => { onChange(o.value); setOpen(false) }}>
                  <Check className={cn('size-4', o.value === value ? 'opacity-100' : 'opacity-0')} />
                  <span className='whitespace-normal'>{o.label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
          {footer && <div className='border-t p-1'>{footer(() => setOpen(false))}</div>}
        </Command>
      </PopoverContent>
    </Popover>
  )
}
