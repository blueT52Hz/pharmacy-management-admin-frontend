import { useState } from 'react'
import { ChevronsUpDown } from 'lucide-react'
import { useInteractionCatalog } from '@/api/hooks/use-interaction-catalog'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

export interface PickedDrug {
  registrationNumber: string
  drugName: string
}

interface Props {
  value: PickedDrug | null
  goodsOnly: boolean
  onChange: (drug: PickedDrug) => void
}

const PLACEHOLDER = 'Chọn thuốc: tên / số đăng ký / hoạt chất'

/** Ô chọn thuốc, tìm phía BE trên danh sách ánh xạ thuốc → hoạt chất. Chỉ gọi API khi đang mở. */
export function DrugPairsPicker({ value, goodsOnly, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const search = useDebouncedValue(q.trim(), 300)
  const { data, isLoading, error } = useInteractionCatalog('mappings', { page: 1, limit: 20, search, goodsOnly }, open)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type='button' variant='outline' role='combobox' aria-expanded={open} className='w-full max-w-md justify-between font-normal'>
          <span className='truncate'>{value ? `${value.drugName} (${value.registrationNumber})` : PLACEHOLDER}</span>
          <ChevronsUpDown className='ms-2 size-4 shrink-0 opacity-50' />
        </Button>
      </PopoverTrigger>
      <PopoverContent className='w-[var(--radix-popover-trigger-width)] min-w-80 p-0' align='start'>
        <Command shouldFilter={false}>
          <CommandInput value={q} onValueChange={setQ} placeholder='Tên thuốc, số đăng ký hoặc hoạt chất...' />
          <CommandList>
            <CommandEmpty>{error ? 'Không tải được danh sách thuốc' : isLoading ? 'Đang tìm...' : 'Không tìm thấy'}</CommandEmpty>
            <CommandGroup>
              {(data?.hits ?? []).map((d) => (
                <CommandItem
                  key={d.registrationNumber}
                  value={d.registrationNumber}
                  onSelect={() => {
                    onChange({ registrationNumber: d.registrationNumber, drugName: d.drugName })
                    setOpen(false)
                  }}
                >
                  <div className='flex flex-col'>
                    <span>{d.drugName}</span>
                    <span className='text-muted-foreground text-xs'>
                      {d.registrationNumber}
                      {d.ingredients.some((i) => i.name) && ` · ${d.ingredients.flatMap((i) => (i.name ? [i.name] : [])).join(', ')}`}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
