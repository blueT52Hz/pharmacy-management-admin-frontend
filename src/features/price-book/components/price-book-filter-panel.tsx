import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { CategoryFilterField } from '@/features/drugs/components/products-filter-extra-sections'
import { FilterSection } from '@/features/drugs/components/products-filter-sections'
import { usePriceBookSearch } from './use-price-book-search'

function FilterContent() {
  const { search, patch } = usePriceBookSearch()
  return (
    <div data-tour='price-book-filters' className='space-y-1.5'>
      <FilterSection title='Nhóm hàng' active={Boolean(search.categoryIds?.length)}>
        <CategoryFilterField
          value={search.categoryIds ?? []}
          onChange={(ids) => patch({ categoryIds: ids?.length ? ids : undefined })}
        />
      </FilterSection>
    </div>
  )
}

const COLLAPSED_KEY = 'price-book-filter-collapsed'

/** Cột lọc trái (lg+), thu gọn được, nhớ trạng thái — cùng khuôn ProductsFilterPanel. */
export function PriceBookFilterPanel() {
  const { reset, activeCount } = usePriceBookSearch()
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(COLLAPSED_KEY) === '1' } catch { return false }
  })
  const toggle = () => {
    const next = !collapsed
    setCollapsed(next)
    try { localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0') } catch { /* chỉ là tiện ích */ }
  }
  return (
    <aside className={cn('relative hidden min-h-0 shrink-0 flex-col transition-[width] lg:flex', collapsed ? 'w-0' : 'bg-card/50 w-64 rounded-xl border p-2 shadow-xs')}>
      {collapsed ? (
        <Button
          variant='outline'
          size='icon'
          className='absolute top-1/2 -right-4 z-20 size-8 -translate-y-1/2 rounded-full shadow-sm'
          aria-label='Mở bộ lọc'
          title='Mở bộ lọc'
          onClick={toggle}
        >
          <ChevronRight className='size-5' />
        </Button>
      ) : (
        <div className='flex items-center justify-between pb-1 pe-2.5'>
          <span className='text-sm font-semibold'>Bộ lọc</span>
          <div className='flex items-center gap-1'>
            {activeCount > 0 && (
              <Button variant='link' size='sm' className='h-auto p-0' onClick={reset}>Bỏ lọc ({activeCount})</Button>
            )}
            <Button
              variant='ghost'
              size='icon'
              className='size-6'
              aria-label='Thu gọn bộ lọc'
              title='Thu gọn bộ lọc'
              onClick={toggle}
            >
              <ChevronLeft className='size-4' />
            </Button>
          </div>
        </div>
      )}
      <ScrollArea
        type='auto'
        className={cn('min-h-0 flex-1 pe-2.5 [&_[data-slot=scroll-area-scrollbar]]:w-1.5', collapsed && 'invisible')}
      >
        <FilterContent />
      </ScrollArea>
    </aside>
  )
}
