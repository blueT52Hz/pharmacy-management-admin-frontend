import { useMemo, useState } from 'react'
import {
  NO_LOCATION, STOCK_FILTER_LABELS, STOCK_OP_LABELS, type StockFilter, type StockOp,
} from '@/api/contract'
import { isProductFromBe } from '@/api/contract/be-missing-fields'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { useLocations } from '@/api/hooks/use-locations'
import { buildCategoryTree } from '@/lib/category-tree'
import { Input } from '@/components/ui/input'
import { CategoryTreeList } from '@/components/category-tree/category-tree-list'
import { FilterTagsTrigger, MultiSelectFilter } from './products-filter-multi-select'
import { FilterSection, RadioList, SelectFilter } from './products-filter-sections'
import { useProductsSearch } from './use-products-search'

const entries = <T extends string>(labels: Record<T, string>) =>
  (Object.entries(labels) as [T, string][]).map(([value, label]) => ({ value, label }))

/** Ô "Chọn nhóm hàng" dạng tag + popover cây checkbox — thuần, dùng lại ở trang Thiết lập giá. */
export function CategoryFilterField({ value, onChange, single }: {
  value: string[]
  onChange: (ids: string[] | undefined) => void
  /** Chỉ chọn một nhóm (chế độ BE: BE lọc `categoryId` đơn). Tick nhóm khác thì thay nhóm cũ. */
  single?: boolean
}) {
  const { data: categories = [] } = useDrugCategories()
  const tree = useMemo(() => buildCategoryTree(categories), [categories])
  const options = useMemo(() => categories.map((c) => ({ value: c.id, label: c.name })), [categories])
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  return (
    <FilterTagsTrigger
      options={options}
      value={value}
      onChange={onChange}
      placeholder='Chọn nhóm hàng'
      open={open}
      onOpenChange={setOpen}
    >
      <div className='space-y-2 p-2'>
        <Input autoFocus placeholder='Tìm nhóm...' value={q} onChange={(e) => setQ(e.target.value)} className='h-8' />
        <div className='max-h-72 overflow-y-auto'>
          <CategoryTreeList
            nodes={tree}
            search={q}
            mode='checkbox'
            selected={value}
            onSelectedChange={(next) => {
              if (!single) return onChange(next)
              // Giữ đúng nhóm vừa tick (phần tử mới so với trước đó); bỏ tick thì rỗng.
              const added = next.filter((id) => !value.includes(id))
              onChange(added.length ? [added[added.length - 1]] : next.slice(-1))
            }}
          />
        </div>
      </div>
    </FilterTagsTrigger>
  )
}

/** Nhóm hàng của trang Hàng hoá: gắn CategoryFilterField vào URL /products. */
export function CategoryFilterSection() {
  const { search, patch } = useProductsSearch()
  const value = search.categoryIds ?? []
  return (
    <FilterSection title='Nhóm hàng' active={value.length > 0}>
      <CategoryFilterField
        value={value}
        single={isProductFromBe()}
        onChange={(ids) => patch({ categoryIds: ids?.length ? ids : undefined })}
      />
    </FilterSection>
  )
}

/** Tồn kho: dropdown "Tiêu chí tồn" như KiotViet; "Tùy chỉnh" mở toán tử + số (ghi URL khi blur/Enter). */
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
    <FilterSection title='Tồn kho' active={stock !== 'all'} beMissing={isProductFromBe()}>
      <p className='text-muted-foreground text-xs'>Tiêu chí tồn</p>
      <SelectFilter
        ariaLabel='Tiêu chí tồn'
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
          <SelectFilter
            ariaLabel='Toán tử so sánh'
            options={entries(STOCK_OP_LABELS)}
            value={search.stockOp ?? 'lt'}
            onChange={(v) => patch({ stockOp: v as StockOp })}
          />
          <Input
            type='number'
            inputMode='numeric'
            placeholder='Giá trị'
            aria-label='Giá trị tồn'
            className='h-8 w-24 shrink-0'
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
    <FilterSection title='Thời gian tạo' active={hasRange} beMissing={isProductFromBe()}>
      <RadioList
        inline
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

/** Vị trí: chọn nhiều có tìm + "Không có vị trí" (OR giữa các mục đã chọn). */
export function LocationFilterSection() {
  const { search, patch } = useProductsSearch()
  const { data: locations = [] } = useLocations()
  const options = [
    { value: NO_LOCATION, label: 'Không có vị trí' },
    ...locations.map((l) => ({ value: l.id, label: l.name })),
  ]
  const value = search.locationIds ?? []
  return (
    <FilterSection title='Vị trí' active={value.length > 0} beMissing={isProductFromBe()}>
      <MultiSelectFilter
        placeholder='Chọn vị trí'
        options={options}
        value={value}
        onChange={(v) => patch({ locationIds: v })}
      />
    </FilterSection>
  )
}
