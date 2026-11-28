import { useState } from 'react'
import { Check, ChevronsUpDown, Plus, X } from 'lucide-react'
import { containsVi } from '@/lib/text'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from '@/components/ui/command'
import { FormControl } from '@/components/ui/form'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

type Item = { id: string; name: string }

type Props = {
  items: Item[]
  value: string[]
  onChange: (ids: string[]) => void
  multiple?: boolean
  placeholder: string
  /** Tạo mục từ chuỗi đang gõ. Trả mục mới, hoặc null nếu lỗi (caller đã báo lỗi). */
  onCreate?: (name: string) => Promise<Item | null>
  disabled?: boolean
  invalid?: boolean
}

const norm = (s: string) => s.trim().toLocaleLowerCase('vi')

/**
 * Combobox danh mục chỉ có tên (Đường dùng, Vị trí) với dòng "+ Tạo mới" inline.
 * Dùng trong `FormItem` (trigger bọc `FormControl` để nhãn trỏ đúng ô). `multiple`: chip nằm trong trigger, trigger cao dần.
 */
export function CatalogPickerWithCreate({
  items, value, onChange, multiple, placeholder, onCreate, disabled, invalid,
}: Props) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const selected = items.filter((i) => value.includes(i.id))
  const term = search.trim()
  const exists = items.some((i) => norm(i.name) === norm(term))

  const pick = (id: string) => {
    if (!multiple) {
      onChange([id])
      setOpen(false)
      return
    }
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id])
  }

  const create = async () => {
    if (!onCreate || !term || creating) return
    setCreating(true)
    try {
      const item = await onCreate(term)
      if (!item) return
      setSearch('')
      if (multiple) onChange([...value, item.id])
      else {
        onChange([item.id])
        setOpen(false)
      }
    } finally {
      setCreating(false)
    }
  }

  const label = selected.length === 0 ? placeholder : selected[0].name
  const remove = (id: string) => onChange(value.filter((v) => v !== id))

  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        setOpen(v)
        if (!v) setSearch('')
      }}
    >
      <PopoverTrigger asChild>
        <FormControl>
          <Button
            type='button'
            variant='outline'
            role='combobox'
            aria-expanded={open}
            disabled={disabled}
            data-multiple={multiple ? '' : undefined}
            className={cn(
              'w-full justify-between font-normal',
              multiple && 'h-auto min-h-8 flex-wrap justify-start gap-1 px-2 py-1 has-[>svg]:px-2',
              selected.length === 0 && 'text-muted-foreground',
              invalid && 'border-destructive'
            )}
          >
            {multiple && selected.length > 0 ? (
              selected.map((s) => (
                <Badge key={s.id} variant='secondary' className='max-w-full gap-1 rounded-sm px-1.5 font-normal'>
                  <span className='truncate'>{s.name}</span>
                  {!disabled && (
                    <span
                      role='button'
                      tabIndex={-1}
                      aria-label={`Bỏ ${s.name}`}
                      className='hover:text-destructive'
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation()
                        remove(s.id)
                      }}
                    >
                      <X className='size-3' />
                    </span>
                  )}
                </Badge>
              ))
            ) : (
              <span className={cn('truncate', multiple && 'px-1')}>{label}</span>
            )}
            <ChevronsUpDown className='ms-auto size-4 shrink-0 opacity-50' />
          </Button>
        </FormControl>
      </PopoverTrigger>
      <PopoverContent className='w-72 p-0' align='start'>
        <Command filter={(v, s) => (containsVi(v, s) ? 1 : 0)}>
          <CommandInput placeholder='Tìm hoặc gõ tên mới...' value={search} onValueChange={setSearch} />
          <CommandList>
            <CommandEmpty>Không có kết quả</CommandEmpty>
            <CommandGroup>
              {items.map((i) => (
                <CommandItem key={i.id} value={i.name} onSelect={() => pick(i.id)}>
                  <Check className={cn('size-4', value.includes(i.id) ? 'opacity-100' : 'opacity-0')} />
                  {i.name}
                </CommandItem>
              ))}
            </CommandGroup>
            {onCreate && term && !exists && (
              <CommandGroup forceMount>
                <CommandItem forceMount value={`tao-moi ${term}`} disabled={creating} onSelect={create}>
                  <Plus className='size-4' />
                  Tạo mới "{term}"
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
