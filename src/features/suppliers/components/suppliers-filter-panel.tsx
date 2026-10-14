import { useState } from 'react'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { DocDateFilterSection, isCustomDateRange } from '@/components/stock-doc/doc-date-filter-section'
import { DocFilterAside } from '@/components/stock-doc/doc-filter-aside'
import { FilterSection, RadioList } from '@/features/drugs/components/products-filter-sections'
import { AmountInput } from './amount-input'
import { SupplierGroupFilterSection } from './supplier-group-filter-section'
import { useSuppliersSearch } from './use-suppliers-search'

const STATUS = [
  { value: 'all', label: 'Tất cả' },
  { value: 'active', label: 'Đang hoạt động' },
  { value: 'inactive', label: 'Ngừng hoạt động' },
]

const SubLabel = ({ children }: { children: string }) => <p className='text-muted-foreground text-xs font-medium'>{children}</p>

/** Cặp ô Từ/Tới + cảnh báo Từ > Tới. `tick` đổi khi Bỏ lọc → dựng lại ô, huỷ debounce đang chờ. */
function RangeInputs({ tick, ariaPrefix, min, max, onMin, onMax }: {
  tick: number
  ariaPrefix: string
  min?: number
  max?: number
  onMin: (v?: number) => void
  onMax: (v?: number) => void
}) {
  return (
    <>
      <AmountInput key={`min-${tick}`} label='Từ' ariaPrefix={ariaPrefix} value={min} onChange={onMin} />
      <AmountInput key={`max-${tick}`} label='Tới' ariaPrefix={ariaPrefix} value={max} onChange={onMax} />
      {min !== undefined && max !== undefined && min > max && (
        <p className='text-destructive text-xs'>Giá trị "Từ" đang lớn hơn "Tới"</p>
      )}
    </>
  )
}

/** Thứ tự KiotViet: Nhóm NCC, Tổng mua (Giá trị + Thời gian), Nợ hiện tại, Trạng thái. */
function FilterContent() {
  const { search, patch, reset, activeCount } = useSuppliersSearch()
  const canSeeDebt = useCan('supplier_debt:view')
  const [resetTick, setResetTick] = useState(0)
  const { purchaseMin, purchaseMax, debtMin, debtMax } = search
  const purchaseActive =
    purchaseMin !== undefined || purchaseMax !== undefined || isCustomDateRange(search) || Boolean(search.period)
  return (
    <div className='space-y-3'>
      <div className='flex items-center justify-between'>
        <span className='text-sm font-semibold'>Bộ lọc</span>
        {activeCount > 0 && (
          <Button variant='link' size='sm' className='h-auto p-0' onClick={() => { reset(); setResetTick((t) => t + 1) }}>
            Bỏ lọc ({activeCount})
          </Button>
        )}
      </div>
      <SupplierGroupFilterSection value={search.groupId} onChange={(groupId) => patch({ groupId })} />
      <FilterSection title='Tổng mua' active={purchaseActive}>
        <div className='space-y-3'>
          <div className='space-y-2'>
            <SubLabel>Giá trị</SubLabel>
            <RangeInputs tick={resetTick} ariaPrefix='Tổng mua' min={purchaseMin} max={purchaseMax}
              onMin={(v) => patch({ purchaseMin: v })} onMax={(v) => patch({ purchaseMax: v })} />
          </div>
          <div className='space-y-2'>
            <SubLabel>Thời gian</SubLabel>
            <DocDateFilterSection bare allTime value={search} onChange={patch} />
          </div>
        </div>
      </FilterSection>
      {canSeeDebt && (
        <FilterSection title='Nợ hiện tại' active={debtMin !== undefined || debtMax !== undefined}>
          <div className='space-y-2'>
            <RangeInputs tick={resetTick} ariaPrefix='Nợ hiện tại' min={debtMin} max={debtMax}
              onMin={(v) => patch({ debtMin: v })} onMax={(v) => patch({ debtMax: v })} />
          </div>
        </FilterSection>
      )}
      <FilterSection title='Trạng thái' active={Boolean(search.status)}>
        <RadioList
          options={STATUS}
          value={search.status ?? 'active'}
          onChange={(v) => patch({ status: v === 'inactive' || v === 'all' ? v : undefined })}
        />
      </FilterSection>
    </div>
  )
}

/** Cột lọc trái của danh sách nhà cung cấp. */
export function SuppliersFilterPanel() {
  return (
    <DocFilterAside storageKey='suppliers-filter-collapsed'>
      <FilterContent />
    </DocFilterAside>
  )
}
