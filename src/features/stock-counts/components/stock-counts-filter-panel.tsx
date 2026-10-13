import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { STOCK_COUNT_STATUS_LABELS, stockCountStatusSchema } from '@/api/contract'
import { useStockCountCreators } from '@/api/hooks/use-stock-counts'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { MultiSelectFilter } from '@/features/drugs/components/products-filter-multi-select'
import { FilterSection } from '@/features/drugs/components/products-filter-sections'
import { DEFAULT_STATUSES } from '../stock-counts-search'
import { CountDateFilterSection } from './count-date-filter-section'
import { statusesOf, useStockCountsSearch } from './use-stock-counts-search'

const ALL_STATUSES = stockCountStatusSchema.options
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))

function FilterContent() {
  const { search, patch, reset, activeCount } = useStockCountsSearch()
  const { data: creators = [] } = useStockCountCreators()
  const statuses = statusesOf(search)

  const toggleStatus = (s: (typeof ALL_STATUSES)[number], on: boolean) => {
    const next = on ? [...statuses, s] : statuses.filter((x) => x !== s)
    // Đúng mặc định thì xoá khỏi URL.
    patch({ statuses: sameSet(next, DEFAULT_STATUSES) ? undefined : next })
  }

  return (
    <div className='space-y-3'>
      <div className='flex items-center justify-between'>
        <span className='text-sm font-semibold'>Bộ lọc</span>
        {activeCount > 0 && (
          <Button variant='link' size='sm' className='h-auto p-0' onClick={reset}>Bỏ lọc ({activeCount})</Button>
        )}
      </div>
      <CountDateFilterSection />
      <FilterSection title='Trạng thái' active={Boolean(search.statuses)}>
        <div className='space-y-2'>
          {ALL_STATUSES.map((s) => (
            <Label key={s} className='flex items-center gap-2 font-normal'>
              {/* Ô vuông như KiotViet (Checkbox mặc định bo tròn trông giống radio). */}
              <Checkbox
                className='border-muted-foreground/60 rounded-[4px]'
                checked={statuses.includes(s)}
                onCheckedChange={(v) => toggleStatus(s, v === true)}
              />
              {STOCK_COUNT_STATUS_LABELS[s]}
            </Label>
          ))}
        </div>
      </FilterSection>
      <FilterSection title='Người tạo' active={Boolean(search.createdBy?.length)}>
        <MultiSelectFilter
          placeholder='Chọn người tạo'
          options={creators.map((u) => ({ value: u.id, label: u.fullName }))}
          value={search.createdBy ?? []}
          onChange={(ids) => patch({ createdBy: ids?.length ? ids : undefined })}
        />
      </FilterSection>
    </div>
  )
}

const COLLAPSED_KEY = 'stock-counts-filter-collapsed'

/** Cột lọc trái (lg+), thu gọn được, nhớ trạng thái — cùng khuôn PriceBookFilterPanel. */
export function StockCountsFilterPanel() {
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
        <FilterContent />
      </ScrollArea>
    </aside>
  )
}
