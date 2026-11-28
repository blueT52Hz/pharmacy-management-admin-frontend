import { useState } from 'react'
import { ChevronsUpDown } from 'lucide-react'
import { useCatalogDrugSearch, type BeCatalogDrug } from '@/api/hooks/use-catalog-drugs-be'
import { Badge } from '@/components/ui/badge'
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
  onPick: (drug: BeCatalogDrug) => void
  /** Đã chọn thì hiện tên thuốc thay cho chữ mời chọn. */
  selectedLabel?: string
}

/**
 * Chọn thuốc trong danh mục CSDL Dược của BE (`GET /drug`). Mỗi dòng kèm các sản phẩm đã tạo từ thuốc đó để ADMIN
 * thấy quy cách nào đã có — BE chặn tạo trùng thuốc + bộ đơn vị (1601).
 */
export function DrugFormCatalogDrugPicker({ onPick, selectedLabel }: Props) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const { data = [], isFetching } = useCatalogDrugSearch(search)
  const tooShort = search.trim().length < 2

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type='button' variant='outline' role='combobox' className='w-full justify-between font-normal'>
          {selectedLabel ?? 'Tìm thuốc trong danh mục CSDL Dược (bắt buộc)...'}
          <ChevronsUpDown className='ms-2 size-4 shrink-0 opacity-50' />
        </Button>
      </PopoverTrigger>
      <PopoverContent className='w-[var(--radix-popover-trigger-width)] min-w-80 p-0' align='start'>
        {/* BE đã lọc theo từ khoá — không lọc lại ở client. */}
        <Command shouldFilter={false}>
          <CommandInput value={search} onValueChange={setSearch} placeholder='Tên, mã, thành phần hoặc số đăng ký...' />
          <CommandList>
            <CommandEmpty>
              {tooShort ? 'Gõ ít nhất 2 ký tự' : isFetching ? 'Đang tìm...' : 'Không tìm thấy thuốc'}
            </CommandEmpty>
            {!tooShort && (
              <CommandGroup>
                {data.map((drug) => (
                  <CommandItem
                    key={drug.id}
                    value={drug.id}
                    onSelect={() => {
                      onPick(drug)
                      setOpen(false)
                    }}
                  >
                    <div className='flex flex-col gap-0.5'>
                      <span className='flex items-center gap-2'>
                        {drug.name}
                        {drug.source === 'MANUAL' && <Badge variant='secondary'>Nhập tay</Badge>}
                        {drug.isPrescription && <Badge variant='outline'>Kê đơn</Badge>}
                      </span>
                      <span className='text-muted-foreground text-xs'>
                        {drug.code} · {drug.registrationNumber ?? 'chưa có SĐK'} · {drug.ingredients ?? ''}
                      </span>
                      {drug.products.length > 0 && (
                        <span className='text-xs text-amber-600'>
                          Đã có: {drug.products.map((p) => `${p.code} (${p.packagingSpec ?? p.name})`).join(', ')}
                        </span>
                      )}
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
