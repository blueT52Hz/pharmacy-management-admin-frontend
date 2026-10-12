import { useState } from 'react'
import { Input } from '@/components/ui/input'
import {
  FilterSection,
  RadioList,
  SelectFilter,
} from '@/features/drugs/components/products-filter-sections'
import { COUNT_PERIOD_LABELS, COUNT_PERIODS, type CountPeriod } from '../stock-counts-search'
import { isCustomRange, useStockCountsSearch } from './use-stock-counts-search'

const PERIOD_OPTIONS = COUNT_PERIODS.map((p) => ({ value: p, label: COUNT_PERIOD_LABELS[p] }))

/** "Ngày tạo" như KiotViet: mốc nhanh (mặc định Tháng này) | Tùy chỉnh từ–đến. */
export function CountDateFilterSection() {
  const { search, patch } = useStockCountsSearch()
  const hasRange = isCustomRange(search)
  const [custom, setCustom] = useState(hasRange)
  const showCustom = custom || hasRange
  const invalid = Boolean(search.from && search.to && search.from > search.to)

  return (
    <FilterSection
      title='Ngày tạo'
      active={hasRange || Boolean(search.period && search.period !== 'this-month')}
    >
      <RadioList
        inline
        options={[{ value: 'preset', label: 'Mốc thời gian' }, { value: 'custom', label: 'Tùy chỉnh' }]}
        value={showCustom ? 'custom' : 'preset'}
        onChange={(v) => {
          setCustom(v === 'custom')
          if (v === 'preset') patch({ from: undefined, to: undefined })
        }}
      />
      {showCustom ? (
        <div className='space-y-1.5'>
          <Input
            type='date'
            aria-label='Từ ngày'
            className='h-8'
            value={search.from ?? ''}
            onChange={(e) => patch({ from: e.target.value || undefined })}
          />
          <Input
            type='date'
            aria-label='Đến ngày'
            className='h-8'
            value={search.to ?? ''}
            onChange={(e) => patch({ to: e.target.value || undefined })}
          />
          {invalid && <p className='text-destructive text-xs'>Ngày bắt đầu đang sau ngày kết thúc</p>}
        </div>
      ) : (
        <SelectFilter
          ariaLabel='Mốc thời gian'
          options={PERIOD_OPTIONS}
          value={search.period ?? 'this-month'}
          // Đúng mặc định thì xoá khỏi URL cho gọn.
          onChange={(v) => patch({ period: v === 'this-month' ? undefined : (v as CountPeriod) })}
        />
      )}
    </FilterSection>
  )
}
