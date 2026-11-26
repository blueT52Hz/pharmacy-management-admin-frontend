import { useState } from 'react'
import { Check, ChevronsUpDown } from 'lucide-react'
import { useManufacturerCountries } from '@/api/hooks/use-manufacturers'
import { containsVi } from '@/lib/text'
import { cn } from '@/lib/utils'
import { countryOptions } from './manufacturer-country-options'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

type Props = { value: string; onChange: (country: string) => void }

/** Ô Quốc gia: chọn có tìm kiếm (gõ không dấu cũng được); chọn lại mục đang chọn hoặc "Không chọn" để xoá. */
export function ManufacturerCountryCombobox({ value, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const { data: countries = [] } = useManufacturerCountries()
  const options = countryOptions(countries, value)

  const pick = (country: string) => {
    onChange(country === value ? '' : country)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type='button' variant='outline' role='combobox' aria-expanded={open} aria-label='Quốc gia'
          className='w-full justify-between font-normal'>
          <span className={cn('truncate', !value && 'text-muted-foreground')}>{value || 'Chọn quốc gia'}</span>
          <ChevronsUpDown className='size-4 shrink-0 opacity-50' />
        </Button>
      </PopoverTrigger>
      <PopoverContent className='w-(--radix-popover-trigger-width) p-0' align='start'>
        <Command filter={(item, search) => (containsVi(item, search) ? 1 : 0)}>
          <CommandInput placeholder='Tìm quốc gia...' />
          <CommandList>
            <CommandEmpty>Không có quốc gia phù hợp</CommandEmpty>
            <CommandGroup>
              {value && <CommandItem value='Không chọn' onSelect={() => pick(value)}>Không chọn</CommandItem>}
              {options.map((c) => (
                <CommandItem key={c} value={c} onSelect={() => pick(c)}>
                  <Check className={cn('size-4', c === value ? 'opacity-100' : 'opacity-0')} />
                  {c}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
