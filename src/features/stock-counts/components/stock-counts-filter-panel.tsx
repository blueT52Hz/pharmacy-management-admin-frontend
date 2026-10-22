import { STOCK_COUNT_STATUS_LABELS, stockCountStatusSchema } from '@/api/contract'
import { useStockCountCreators } from '@/api/hooks/use-stock-counts'
import { isRealDomain } from '@/api/real-domains'
import { BeMissing } from '@/components/be-missing'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { DocDateFilterSection } from '@/components/stock-doc/doc-date-filter-section'
import { DocFilterAside } from '@/components/stock-doc/doc-filter-aside'
import { MultiSelectFilter } from '@/features/drugs/components/products-filter-multi-select'
import { FilterSection } from '@/features/drugs/components/products-filter-sections'
import { DEFAULT_STATUSES } from '../stock-counts-search'
import { statusesOf, useStockCountsSearch } from './use-stock-counts-search'

const ALL_STATUSES = stockCountStatusSchema.options
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))

function FilterContent() {
  const { search, patch, reset, activeCount } = useStockCountsSearch()
  const { data: creators = [] } = useStockCountCreators()
  const be = isRealDomain('stock-count')
  // BE: chỉ tick khi đang lọc đúng một trạng thái (mặc định = không lọc).
  const statuses = be ? (search.statuses?.length === 1 ? search.statuses : []) : statusesOf(search)

  const toggleStatus = (s: (typeof ALL_STATUSES)[number], on: boolean) => {
    // BE chỉ lọc được MỘT trạng thái: chọn thì thay hẳn, bỏ chọn thì bỏ lọc.
    if (be) return patch({ statuses: on ? [s] : undefined })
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
      <DocDateFilterSection title={be ? 'Ngày lập phiếu' : undefined} value={search} onChange={patch} />
      <FilterSection title='Trạng thái' active={Boolean(search.statuses)}>
        <div className='space-y-2'>
          {ALL_STATUSES.map((s) => (
            <Label key={s} className='flex items-center gap-2 font-normal'>
              <Checkbox
                checked={statuses.includes(s)}
                onCheckedChange={(v) => toggleStatus(s, v === true)}
              />
              {STOCK_COUNT_STATUS_LABELS[s]}
            </Label>
          ))}
        </div>
      </FilterSection>
      <FilterSection title='Người tạo' active={!be && Boolean(search.createdBy?.length)}>
        {be ? (
          // BE chưa lọc theo người tạo: khoá, không gửi lên.
          <p className='text-sm'><BeMissing>Chọn người tạo</BeMissing></p>
        ) : (
          <MultiSelectFilter
            placeholder='Chọn người tạo'
            options={creators.map((u) => ({ value: u.id, label: u.fullName }))}
            value={search.createdBy ?? []}
            onChange={(ids) => patch({ createdBy: ids?.length ? ids : undefined })}
          />
        )}
      </FilterSection>
    </div>
  )
}

/** Cột lọc trái của danh sách phiếu kiểm kho. */
export function StockCountsFilterPanel() {
  return (
    <DocFilterAside storageKey='stock-counts-filter-collapsed'>
      <FilterContent />
    </DocFilterAside>
  )
}
