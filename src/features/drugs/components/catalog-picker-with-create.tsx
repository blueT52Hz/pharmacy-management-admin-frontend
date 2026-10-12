import { useState } from 'react'
import { Check, ChevronsUpDown, Plus, X } from 'lucide-react'
import { containsVi } from '@/lib/text'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from '@/components/ui/command'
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

/** Combobox danh mục chỉ có tên (Đường dùng, Vị trí) với dòng "+ Tạo mới" inline. */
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

  const label =
    selected.length === 0 ? placeholder : multiple ? selected.map((s) => s.name).join(', ') : selected[0].name

  return (
    <div className='space-y-2'>
      <Popover
        open={open}
        onOpenChange={(v) => {
          setOpen(v)
          if (!v) setSearch('')
        }}
      >
        <PopoverTrigger asChild>
          <Button
            type='button'
            variant='outline'
            role='combobox'
            disabled={disabled}
            aria-invalid={invalid}
            className={cn(
              'w-full justify-between font-normal',
              selected.length === 0 && 'text-muted-foreground',
              invalid && 'border-destructive'
            )}
          >
            <span className='truncate'>{label}</span>
            <ChevronsUpDown className='ms-2 size-4 shrink-0 opacity-50' />
          </Button>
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
      {multiple && selected.length > 0 && (
        <div className='flex flex-wrap gap-1'>
          {selected.map((s) => (
            <Badge key={s.id} variant='secondary' className='gap-1'>
              {s.name}
              <button
                type='button'
                aria-label={`Bỏ ${s.name}`}
                onClick={() => onChange(value.filter((v) => v !== s.id))}
              >
                <X className='size-3' />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}
