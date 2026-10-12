import { useState } from 'react'
import { ChevronsUpDown } from 'lucide-react'
import type { DqgNationalDrug } from '@/api/contract'
import { useDqgNationalDrugs } from '@/api/hooks/use-dqg'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

type Props = {
  onPick: (d: DqgNationalDrug) => void
  disabled?: boolean
  /** Chữ trên nút mở ô tìm. */
  label?: string
  /** Đã chọn thì hiện tên đã chọn thay cho `label`. */
  selectedLabel?: string
}

/** Tìm tay trong toàn bộ danh mục quốc gia khi không gợi ý nào đúng. */
export function DqgNationalDrugPicker({ onPick, disabled, label, selectedLabel }: Props) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const { data = [], isLoading } = useDqgNationalDrugs(q)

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
          {selectedLabel ?? label ?? 'Tìm trong danh mục quốc gia...'}
          <ChevronsUpDown className='ms-2 size-4 shrink-0 opacity-50' />
        </Button>
      </PopoverTrigger>
      <PopoverContent className='w-[var(--radix-popover-trigger-width)] min-w-80 p-0' align='start'>
        {/* Lọc do handler làm theo `q`, không lọc lại ở client. */}
        <Command shouldFilter={false}>
          <CommandInput
            value={q}
            onValueChange={setQ}
            placeholder='Tên, hoạt chất hoặc số đăng ký...'
          />
          <CommandList>
            <CommandEmpty>{isLoading ? 'Đang tìm...' : 'Không tìm thấy'}</CommandEmpty>
            <CommandGroup>
              {data.map((d) => (
                <CommandItem
                  key={d.nationalDrugId}
                  value={d.nationalDrugId}
                  onSelect={() => {
                    onPick(d)
                    setOpen(false)
                  }}
                >
                  <div className='flex flex-col'>
                    <span>{d.name}</span>
                    <span className='text-muted-foreground text-xs'>
                      {d.registrationNumber} · {d.activeIngredient} {d.strength}
                      {d.manufacturerName ? ` · ${d.manufacturerName}` : ''}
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
