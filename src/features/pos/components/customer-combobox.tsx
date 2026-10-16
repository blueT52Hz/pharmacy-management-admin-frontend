import { useState } from 'react'
import { Check, ChevronsUpDown, X } from 'lucide-react'
import { useCustomers } from '@/api/hooks/use-customers'
import { useStoreSettings } from '@/api/hooks/use-store-settings'
import { useBranchStore } from '@/stores/branch-store'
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
  value?: string
  onChange: (customerId?: string) => void
  disabled?: boolean
}

/** Chọn khách theo mã/tên/số điện thoại (không cần gõ dấu). Bỏ trống = khách lẻ. */
export function CustomerCombobox({ value, onChange, disabled }: Props) {
  const [open, setOpen] = useState(false)
  const byBranch = useStoreSettings().settings.customerByBranch
  const workingBranchId = useBranchStore((s) => s.selectedBranchId)
  // Bật "Quản lý KH theo chi nhánh" → chỉ chọn được KH của chi nhánh đang làm việc.
  const { data: choices } = useCustomers(undefined, { branchId: byBranch ? (workingBranchId ?? undefined) : undefined })
  const { data: all } = useCustomers()
  // KH ngừng hoạt động / chi nhánh khác không chọn mới được, nhưng nếu đang được chọn vẫn hiện tên (tra từ danh sách không lọc).
  const customers = (choices ?? []).filter((c) => c.isActive)
  const selected = (all ?? []).find((c) => c.id === value)

  return (
    <div className='flex gap-1'>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type='button'
            variant='outline'
            role='combobox'
            disabled={disabled}
            className='flex-1 justify-between font-normal'
          >
            <span className='truncate'>
              {selected
                ? `${selected.name}${selected.phone ? ` · ${selected.phone}` : ''}`
                : 'Khách lẻ (không khai báo)'}
            </span>
            <ChevronsUpDown className='ms-2 size-4 shrink-0 opacity-50' />
          </Button>
        </PopoverTrigger>
        <PopoverContent className='w-80 p-0' align='start'>
          <Command
            filter={(v, search, keywords) =>
              containsVi([v, ...(keywords ?? [])].join(' '), search) ? 1 : 0
            }
          >
            <CommandInput placeholder='Tìm theo mã, tên hoặc số điện thoại...' />
            <CommandList>
              <CommandEmpty>Không tìm thấy khách hàng</CommandEmpty>
              <CommandGroup>
                {customers.map((c) => (
                  <CommandItem
                    key={c.id}
                    value={`${c.code} ${c.name} ${c.phone}`}
                    keywords={[c.code, c.name, c.phone]}
                    onSelect={() => {
                      onChange(c.id)
                      setOpen(false)
                    }}
                  >
                    <Check
                      className={cn(
                        'size-4',
                        c.id === value ? 'opacity-100' : 'opacity-0'
                      )}
                    />
                    <div className='flex flex-col'>
                      <span>{c.name}</span>
                      <span className='text-muted-foreground text-xs'>
                        {c.code} · {c.phone || 'Chưa có số điện thoại'}
                      </span>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {selected && !disabled && (
        <Button
          type='button'
          variant='ghost'
          size='icon'
          onClick={() => onChange(undefined)}
          aria-label='Bỏ chọn khách hàng'
        >
          <X className='size-4' />
        </Button>
      )}
    </div>
  )
}
