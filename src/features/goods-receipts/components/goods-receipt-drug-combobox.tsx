import { useState } from 'react'
import { Check, ChevronsUpDown } from 'lucide-react'
import type { DrugWithUnits } from '@/api/contract'
import { containsVi } from '@/lib/text'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'

type Props = {
  drugs: DrugWithUnits[]
  value: string
  onChange: (drugId: string) => void
  disabled?: boolean
}

/** Chọn thuốc có ô tìm (theo mã, tên, hoạt chất) — danh mục có cả chục thuốc. */
export function DrugCombobox({ drugs, value, onChange, disabled }: Props) {
  const [open, setOpen] = useState(false)
  const selected = drugs.find((d) => d.id === value)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type='button'
          variant='outline'
          role='combobox'
          disabled={disabled}
          className='w-full justify-between font-normal'
        >
          <span className='truncate'>
            {selected ? `${selected.code} — ${selected.name}` : 'Chọn thuốc'}
          </span>
          <ChevronsUpDown className='ms-2 size-4 shrink-0 opacity-50' />
        </Button>
      </PopoverTrigger>
      <PopoverContent className='w-80 p-0' align='start'>
        <Command
          filter={(value, search, keywords) =>
            containsVi([value, ...(keywords ?? [])].join(' '), search) ? 1 : 0
          }
        >
          <CommandInput placeholder='Tìm theo mã, tên, hoạt chất...' />
          <CommandList>
            <CommandEmpty>Không tìm thấy thuốc</CommandEmpty>
            <CommandGroup>
              {drugs.map((d) => (
                <CommandItem
                  key={d.id}
                  value={`${d.code} ${d.name} ${d.genericName}`}
                  keywords={[d.name, d.genericName, d.code]}
                  onSelect={() => {
                    onChange(d.id)
                    setOpen(false)
                  }}
                >
                  <Check
                    className={cn(
                      'size-4',
                      d.id === value ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                  <div className='flex flex-col'>
                    <span>{d.name}</span>
                    <span className='text-muted-foreground text-xs'>
                      {d.code} · {d.genericName} {d.strength}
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
