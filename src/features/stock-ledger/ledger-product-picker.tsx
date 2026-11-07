import { useState } from 'react'
import { Check, ChevronsUpDown, X } from 'lucide-react'
import { useDrugs } from '@/api/hooks/use-drugs'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

export type LedgerProduct = { id: string; code: string; name: string }

/** Chọn MỘT hàng để lọc sổ kho: gõ tìm trên server (`/drugs?q=`, 20 gợi ý), có nút bỏ chọn. */
export function LedgerProductPicker({
  value,
  onChange,
}: {
  value: LedgerProduct | null
  onChange: (p: LedgerProduct | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const q = useDebouncedValue(text.trim(), 250)
  const { data, isFetching } = useDrugs({ q, page: 1, pageSize: 20 })
  const items = data?.items ?? []

  return (
    <div className='flex items-center'>
      <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setText('') }}>
        <PopoverTrigger asChild>
          <Button
            type='button'
            variant='outline'
            role='combobox'
            aria-label='Hàng hoá'
            className={cn('h-8 w-64 justify-between font-normal', value && 'rounded-e-none')}
          >
            <span className={cn('truncate', !value && 'text-muted-foreground')}>
              {value ? `${value.code} — ${value.name}` : 'Mọi hàng hoá'}
            </span>
            <ChevronsUpDown className='ms-2 size-4 shrink-0 opacity-50' />
          </Button>
        </PopoverTrigger>
        <PopoverContent className='w-80 p-0' align='start'>
          {/* Lọc ở server (bỏ dấu sẵn) → tắt lọc của cmdk. */}
          <Command shouldFilter={false}>
            <CommandInput value={text} onValueChange={setText} placeholder='Tìm theo mã, tên hàng...' />
            <CommandList>
              <CommandEmpty>{isFetching ? 'Đang tìm…' : 'Không tìm thấy hàng'}</CommandEmpty>
              <CommandGroup>
                {items.map((d) => (
                  <CommandItem
                    key={d.id}
                    value={d.id}
                    onSelect={() => {
                      onChange({ id: d.id, code: d.code, name: d.name })
                      setOpen(false)
                    }}
                  >
                    <Check className={cn('size-4', d.id === value?.id ? 'opacity-100' : 'opacity-0')} />
                    <div className='flex min-w-0 flex-col'>
                      <span className='truncate'>{d.name}</span>
                      <span className='text-muted-foreground text-xs'>{d.code}</span>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {value && (
        <Button
          type='button'
          variant='outline'
          size='icon'
          className='size-8 rounded-s-none border-s-0'
          aria-label='Bỏ chọn hàng'
          onClick={() => onChange(null)}
        >
          <X className='size-4' />
        </Button>
      )}
    </div>
  )
}
