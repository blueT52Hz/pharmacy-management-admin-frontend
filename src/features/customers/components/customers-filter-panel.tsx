import { useState } from 'react'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { DocDateFilterSection } from '@/components/stock-doc/doc-date-filter-section'
import { DocFilterAside } from '@/components/stock-doc/doc-filter-aside'
import { FilterSection } from '@/features/drugs/components/products-filter-sections'
import type { CustomersSearch } from '../customers-search'
import { CustomerBranchFilterSection } from './customer-branch-filter-section'
import { CustomerGroupFilterSection } from './customer-group-filter-section'
import {
  CreatorFilterSection, PillChoice, ProvinceFilterSection, RangeInputs,
} from './customers-filter-sections'
import { dateValueOf, useCustomersSearch } from './use-customers-search'

const TYPES = [{ value: '', label: 'Tất cả' }, { value: 'individual', label: 'Cá nhân' }, { value: 'company', label: 'Công ty' }]
const GENDERS = [{ value: '', label: 'Tất cả' }, { value: 'male', label: 'Nam' }, { value: 'female', label: 'Nữ' }]
const STATUS = [{ value: 'all', label: 'Tất cả' }, { value: '', label: 'Đang hoạt động' }, { value: 'inactive', label: 'Ngừng hoạt động' }]

const SubLabel = ({ children }: { children: string }) => <p className='text-muted-foreground text-xs font-medium'>{children}</p>

/**
 * Thứ tự KiotViet: Nhóm KH, Ngày tạo, Người tạo, Loại KH, Giới tính, Sinh nhật, Ngày giao dịch cuối,
 * Tổng bán (Giá trị + Thời gian), Nợ hiện tại, Khu vực giao hàng, Trạng thái.
 */
function FilterContent() {
  const { search, patch, patchDate, reset, activeCount, byBranch } = useCustomersSearch()
  const canSeeDebt = useCan('customer-debt:read')
  const [resetTick, setResetTick] = useState(0)
  const { salesMin, salesMax, debtMin, debtMax } = search
  const salesDate = dateValueOf(search, 'sales')
  const salesActive =
    salesMin !== undefined || salesMax !== undefined || Boolean(salesDate.period || salesDate.from || salesDate.to)
  return (
    <div data-tour='customers-filters' className='space-y-3'>
      <div className='flex items-center justify-between'>
        <span className='text-sm font-semibold'>Bộ lọc</span>
        {activeCount > 0 && (
          <Button variant='link' size='sm' className='h-auto p-0' onClick={() => { reset(); setResetTick((t) => t + 1) }}>
            Bỏ lọc ({activeCount})
          </Button>
        )}
      </div>
      {byBranch && <CustomerBranchFilterSection value={search.branchIds} onChange={(branchIds) => patch({ branchIds })} />}
      <CustomerGroupFilterSection value={search.groupId} onChange={(groupId) => patch({ groupId })} />
      <DocDateFilterSection key={`created-${resetTick}`} title='Ngày tạo' allTime
        value={dateValueOf(search, 'created')} onChange={(v) => patchDate('created', v)} />
      <CreatorFilterSection value={search.createdBy} onChange={(createdBy) => patch({ createdBy })} />
      <FilterSection title='Loại khách hàng' active={Boolean(search.type)}>
        <PillChoice label='Loại khách hàng' options={TYPES} value={search.type ?? ''}
          onChange={(v) => patch({ type: (v || undefined) as CustomersSearch['type'] })} />
      </FilterSection>
      <FilterSection title='Giới tính' active={Boolean(search.gender)}>
        <PillChoice label='Giới tính' options={GENDERS} value={search.gender ?? ''}
          onChange={(v) => patch({ gender: (v || undefined) as CustomersSearch['gender'] })} />
      </FilterSection>
      <DocDateFilterSection key={`birthday-${resetTick}`} title='Sinh nhật' allTime
        value={dateValueOf(search, 'birthday')} onChange={(v) => patchDate('birthday', v)} />
      <DocDateFilterSection key={`lastTx-${resetTick}`} title='Ngày giao dịch cuối' allTime
        value={dateValueOf(search, 'lastTx')} onChange={(v) => patchDate('lastTx', v)} />
      <FilterSection title='Tổng bán' active={salesActive}>
        <div className='space-y-3'>
          <div className='space-y-2'>
            <SubLabel>Giá trị</SubLabel>
            <RangeInputs tick={resetTick} ariaPrefix='Tổng bán' min={salesMin} max={salesMax}
              onMin={(v) => patch({ salesMin: v })} onMax={(v) => patch({ salesMax: v })} />
          </div>
          <div className='space-y-2'>
            <SubLabel>Thời gian</SubLabel>
            <DocDateFilterSection key={`sales-${resetTick}`} bare allTime value={salesDate} onChange={(v) => patchDate('sales', v)} />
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
      <ProvinceFilterSection value={search.province} onChange={(province) => patch({ province })} />
      <FilterSection title='Trạng thái' active={Boolean(search.status)}>
        <PillChoice label='Trạng thái' options={STATUS} value={search.status ?? ''}
          onChange={(v) => patch({ status: (v || undefined) as CustomersSearch['status'] })} />
      </FilterSection>
    </div>
  )
}

/** Cột lọc trái của danh sách khách hàng. */
export function CustomersFilterPanel() {
  return (
    <DocFilterAside storageKey='customers-filter-collapsed'>
      <FilterContent />
    </DocFilterAside>
  )
}
