import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  PRICE_COMPARE_OP_LABELS, STOCK_FILTER_LABELS,
  type PriceCompareBase, type PriceCompareOp, type PriceStockFilter,
} from '@/api/contract'
import { usePriceBooks } from '@/api/hooks/use-price-books'
import { useCan, useCanSeeCost } from '@/hooks/use-can'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { CategoryFilterField } from '@/features/drugs/components/products-filter-extra-sections'
import { FilterSection, SelectFilter } from '@/features/drugs/components/products-filter-sections'
import { PriceBookSelector } from './price-book-selector'
import { GENERAL_BOOK_ID, selectedBookIds, usePriceBookSearch } from './use-price-book-search'

/** Radix Select không nhận value '' → 'none' = chưa chọn. */
const NONE = 'none'
const STOCK_OPTIONS = (['all', 'below_min', 'above_max', 'in_stock', 'out_of_stock'] as PriceStockFilter[]).map(
  (v) => ({ value: v, label: STOCK_FILTER_LABELS[v] })
)
const OP_OPTIONS = [
  { value: NONE, label: 'Chọn điều kiện' },
  ...(Object.entries(PRICE_COMPARE_OP_LABELS) as [PriceCompareOp, string][]).map(([value, label]) => ({ value, label })),
]
const COMPARE_OPTIONS = [
  { value: NONE, label: 'Chọn giá so sánh' },
  { value: 'avgCost', label: 'Giá vốn' },
  { value: 'lastPurchaseCost', label: 'Giá nhập cuối' },
]

type Props = { onCreateBook: () => void; onEditBook: (id: string) => void }

function FilterContent({ onCreateBook, onEditBook }: Props) {
  const { search, patch, reset, activeCount } = usePriceBookSearch()
  const { data: books = [] } = usePriceBooks()
  const canEdit = useCan('price-book:update')
  // So giá bán với giá vốn: BE bỏ qua bộ lọc này với người không có quyền xem giá vốn (D5) → ẩn.
  const seeCost = useCanSeeCost()
  const bookIds = selectedBookIds(search)

  return (
    <div data-tour='price-book-filters' className='space-y-3'>
      <div className='flex items-center justify-between'>
        <span className='text-sm font-semibold'>Bộ lọc</span>
        {activeCount > 0 && (
          <Button variant='link' size='sm' className='h-auto p-0' onClick={reset}>Bỏ lọc ({activeCount})</Button>
        )}
      </div>
      {/* Chấm xanh khi lựa chọn khác mặc định (chỉ Bảng giá chung) — như KiotViet. */}
      <FilterSection
        title='Bảng giá'
        active={bookIds.length !== 1 || bookIds[0] !== GENERAL_BOOK_ID}
        action={canEdit && (
          <Button variant='link' size='sm' className='h-auto p-0' onClick={onCreateBook}>Tạo mới</Button>
        )}
      >
        <PriceBookSelector
          books={books}
          value={bookIds}
          // Đúng mặc định thì xoá khỏi URL cho gọn.
          onChange={(ids) => patch({ bookIds: ids.length === 1 && ids[0] === GENERAL_BOOK_ID ? undefined : ids })}
          canEdit={canEdit}
          onCreate={onCreateBook}
          onEdit={onEditBook}
        />
      </FilterSection>
      <FilterSection title='Nhóm hàng' active={Boolean(search.categoryIds?.length)}>
        <CategoryFilterField
          value={search.categoryIds ?? []}
          onChange={(ids) => patch({ categoryIds: ids?.length ? ids : undefined })}
        />
      </FilterSection>
      <FilterSection title='Tồn kho' active={Boolean(search.stock && search.stock !== 'all')}>
        <SelectFilter
          ariaLabel='Tồn kho'
          options={STOCK_OPTIONS}
          value={search.stock ?? 'all'}
          onChange={(v) => patch({ stock: v === 'all' ? undefined : (v as PriceStockFilter) })}
        />
      </FilterSection>
      {seeCost && (
      <FilterSection title='Giá bán' active={Boolean(search.priceOp && search.priceCompare)}>
        <SelectFilter
          ariaLabel='Điều kiện giá'
          options={OP_OPTIONS}
          value={search.priceOp ?? NONE}
          onChange={(v) => patch({ priceOp: v === NONE ? undefined : (v as PriceCompareOp) })}
        />
        <SelectFilter
          ariaLabel='Giá so sánh'
          options={COMPARE_OPTIONS}
          value={search.priceCompare ?? NONE}
          onChange={(v) => patch({ priceCompare: v === NONE ? undefined : (v as PriceCompareBase) })}
        />
      </FilterSection>
      )}
    </div>
  )
}

const COLLAPSED_KEY = 'price-book-filter-collapsed'

/** Cột lọc trái (lg+), thu gọn được, nhớ trạng thái — cùng khuôn ProductsFilterPanel. */
export function PriceBookFilterPanel(props: Props) {
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(COLLAPSED_KEY) === '1' } catch { return false }
  })
  const toggle = () => {
    const next = !collapsed
    setCollapsed(next)
    try { localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0') } catch { /* chỉ là tiện ích */ }
  }
  return (
    <aside className={cn('relative hidden min-h-0 shrink-0 flex-col transition-[width] lg:flex', collapsed ? 'w-0' : 'w-64')}>
      <Button
        variant='outline'
        size='icon'
        className='absolute top-1/2 -right-6 z-20 size-8 -translate-y-1/2 rounded-full shadow-sm'
        aria-label={collapsed ? 'Mở bộ lọc' : 'Thu gọn bộ lọc'}
        title={collapsed ? 'Mở bộ lọc' : 'Thu gọn bộ lọc'}
        onClick={toggle}
      >
        {collapsed ? <ChevronRight className='size-5' /> : <ChevronLeft className='size-5' />}
      </Button>
      <ScrollArea className={cn('min-h-0 flex-1 pe-2.5 [&_[data-slot=scroll-area-scrollbar]]:w-1.5', collapsed && 'invisible')}>
        <FilterContent {...props} />
      </ScrollArea>
    </aside>
  )
}
