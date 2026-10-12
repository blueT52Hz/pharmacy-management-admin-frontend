import { useState } from 'react'
import {
  NO_LOCATION, STOCK_FILTER_LABELS, STOCK_OP_LABELS, type StockFilter, type StockOp,
} from '@/api/contract'
import { useLocations } from '@/api/hooks/use-locations'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CheckList, FilterSection, RadioList } from './products-filter-sections'
import { useProductsSearch } from './use-products-search'

const entries = <T extends string>(labels: Record<T, string>) =>
  (Object.entries(labels) as [T, string][]).map(([value, label]) => ({ value, label }))

/** Tồn kho: các mức có sẵn + "Tùy chỉnh" (toán tử + số, ghi URL khi blur/Enter). */
export function StockFilterSection() {
  const { search, patch } = useProductsSearch()
  const stock = search.stock ?? 'all'
  const [draft, setDraft] = useState(search.stockValue?.toString() ?? '')

  const commitValue = () => {
    const raw = draft.trim()
    const n = raw === '' ? undefined : Number(raw)
    // Gõ dở/không phải số → giữ nguyên URL, không gửi giá trị rác.
    if (n !== undefined && !Number.isFinite(n)) return
    const next = n === undefined ? undefined : Math.trunc(n)
    if (next !== search.stockValue) patch({ stockValue: next })
  }

  return (
    <FilterSection title='Tồn kho'>
      <RadioList
        options={entries(STOCK_FILTER_LABELS)}
        value={stock}
        onChange={(v) => {
          const next = v as StockFilter
          if (next === 'custom') {
            patch({ stock: 'custom', stockOp: search.stockOp ?? 'lt' })
            return
          }
          setDraft('')
          patch({ stock: next === 'all' ? undefined : next, stockOp: undefined, stockValue: undefined })
        }}
      />
      {stock === 'custom' && (
        <div className='flex gap-2'>
          <Select value={search.stockOp ?? 'lt'} onValueChange={(v) => patch({ stockOp: v as StockOp })}>
            <SelectTrigger className='h-8 w-28'><SelectValue /></SelectTrigger>
            <SelectContent>
              {entries(STOCK_OP_LABELS).map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            type='number'
            inputMode='numeric'
            placeholder='Số lượng'
            className='h-8 flex-1'
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitValue}
            onKeyDown={(e) => e.key === 'Enter' && commitValue()}
          />
        </div>
      )}
    </FilterSection>
  )
}

/** Thời gian tạo: Toàn thời gian | Tùy chỉnh từ–đến (input date → YYYY-MM-DD). */
export function CreatedAtFilterSection() {
  const { search, patch } = useProductsSearch()
  const hasRange = Boolean(search.createdFrom || search.createdTo)
  const [custom, setCustom] = useState(hasRange)
  const showCustom = custom || hasRange
  const invalid = Boolean(search.createdFrom && search.createdTo && search.createdFrom > search.createdTo)

  return (
    <FilterSection title='Thời gian tạo'>
      <RadioList
        options={[{ value: 'all', label: 'Toàn thời gian' }, { value: 'custom', label: 'Tùy chỉnh' }]}
        value={showCustom ? 'custom' : 'all'}
        onChange={(v) => {
          setCustom(v === 'custom')
          if (v === 'all') patch({ createdFrom: undefined, createdTo: undefined })
        }}
      />
      {showCustom && (
        <div className='space-y-1.5'>
          <Input
            type='date'
            aria-label='Từ ngày'
            className='h-8'
            value={search.createdFrom ?? ''}
            onChange={(e) => patch({ createdFrom: e.target.value || undefined })}
          />
          <Input
            type='date'
            aria-label='Đến ngày'
            className='h-8'
            value={search.createdTo ?? ''}
            onChange={(e) => patch({ createdTo: e.target.value || undefined })}
          />
          {invalid && <p className='text-destructive text-xs'>Ngày bắt đầu đang sau ngày kết thúc</p>}
        </div>
      )}
    </FilterSection>
  )
}

/** Vị trí: checkbox từng vị trí + "Không có vị trí" (OR giữa các ô đã chọn). */
export function LocationFilterSection() {
  const { search, patch } = useProductsSearch()
  const { data: locations = [] } = useLocations()
  const options = [
    { value: NO_LOCATION, label: 'Không có vị trí' },
    ...locations.map((l) => ({ value: l.id, label: l.name })),
  ]
  return (
    <FilterSection title='Vị trí'>
      <div className='max-h-48 overflow-y-auto'>
        <CheckList options={options} value={search.locationIds ?? []} onChange={(v) => patch({ locationIds: v })} />
      </div>
    </FilterSection>
  )
}
