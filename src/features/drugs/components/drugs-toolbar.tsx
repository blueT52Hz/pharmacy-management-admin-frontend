import { useEffect, useRef, useState, type ReactNode } from 'react'
import { type Table } from '@tanstack/react-table'
import {
  DRUG_SEARCH_FIELD_LABELS, type DrugListItem, type DrugSearchField,
} from '@/api/contract'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { BeMissing } from '@/components/be-missing'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DataTableViewOptions } from '@/components/data-table/view-options'
import { isBeMissingName } from './be-missing-field'
import { ProductsAdvancedSearchPopover } from './products-advanced-search-popover'
import { ProductsFilterSheetButton } from './products-filter-panel'
import { useProductsSearch } from './use-products-search'

/** Trường tìm → tên trường dữ liệu tương ứng, để tra danh sách BE-missing. */
const BE_SEARCH_FIELD_NAME: Partial<Record<DrugSearchField, string>> = { registration: 'registrationNumber' }

/**
 * Ô tìm theo trường (Mã-tên / SĐK / Hoạt chất / Hãng) + nút Bộ lọc (màn hẹp) + chọn cột.
 * Ô tìm debounce 300ms vì mỗi lần gõ đều đổi URL và gọi lại API.
 */
export function DrugsToolbar({ table, actions }: {
  table: Table<DrugListItem>
  /** Nút bên phải: Tạo mới + Xuất file (hoặc thanh thao tác hàng loạt khi đã chọn hàng). */
  actions?: ReactNode
}) {
  const { search, patch } = useProductsSearch()
  const [value, setValue] = useState((table.getState().globalFilter as string) ?? '')
  const debounced = useDebouncedValue(value, 300)
  useEffect(() => {
    // Chỉ ghi khi khác URL — tránh lần mount đầu reset về trang 1.
    if (debounced.trim() !== ((table.getState().globalFilter as string) ?? '')) {
      table.setGlobalFilter(debounced)
    }
  }, [debounced, table])
  // "Bỏ lọc" xoá filter trên URL → xoá luôn chữ trong ô. Chỉ chạy khi URL đổi về rỗng
  // và ô không đang chờ debounce (tránh ghi đè khi người dùng đang gõ).
  const urlFilter = (table.getState().globalFilter as string) ?? ''
  const live = useRef({ value, debounced })
  live.current = { value, debounced }
  useEffect(() => {
    const { value: v, debounced: d } = live.current
    if (urlFilter === '' && v !== '' && v === d) setValue('')
  }, [urlFilter])
  const field = search.searchField ?? 'code_name'
  return (
    <div role='toolbar' className='flex flex-wrap items-center gap-2'>
      <ProductsFilterSheetButton />
      <div data-tour='products-search' className='flex h-8 flex-1 items-center rounded-md border sm:max-w-md'>
        <Select value={field} onValueChange={(v) => patch({ searchField: v as DrugSearchField })}>
          <SelectTrigger size='sm' className='w-40 rounded-e-none border-0 border-e shadow-none data-[size=sm]:h-full'><SelectValue /></SelectTrigger>
          <SelectContent>
            {(Object.entries(DRUG_SEARCH_FIELD_LABELS) as [DrugSearchField, string][]).map(([v, l]) => (
              // Chế độ BE: BE chưa có số đăng ký → không cho chọn làm trường tìm.
              <SelectItem key={v} value={v} disabled={isBeMissingName(BE_SEARCH_FIELD_NAME[v] ?? '')}>
                {isBeMissingName(BE_SEARCH_FIELD_NAME[v] ?? '') ? <BeMissing>{l}</BeMissing> : l}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input value={value} onChange={(e) => setValue(e.target.value)}
          placeholder={`Tìm theo ${DRUG_SEARCH_FIELD_LABELS[field].toLowerCase()}`}
          className='h-full border-0 shadow-none focus-visible:ring-0' />
      </div>
      <ProductsAdvancedSearchPopover />
      <div className='ms-auto flex flex-wrap items-center gap-2'>
        {actions}
        <DataTableViewOptions table={table} />
      </div>
    </div>
  )
}
