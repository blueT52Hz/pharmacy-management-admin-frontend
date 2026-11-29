import { useState } from 'react'
import { INTERNAL_USE_STATUS_LABELS, internalUseStatusSchema } from '@/api/contract'
import { useCanManageInternalUseTypes, useInternalUseTypes } from '@/api/hooks/use-internal-use-types'
import { useInternalUseStaff } from '@/api/hooks/use-internal-uses'
import { useBranchViewScope } from '@/hooks/use-branch-view-scope'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { DocDateFilterSection } from '@/components/stock-doc/doc-date-filter-section'
import { DocFilterAside } from '@/components/stock-doc/doc-filter-aside'
import { MultiSelectFilter } from '@/features/drugs/components/products-filter-multi-select'
import { FilterSection } from '@/features/drugs/components/products-filter-sections'
import { DEFAULT_IU_STATUSES } from '../internal-uses-search'
import { InternalUseTypeManagerDialog } from './internal-use-type-manager-dialog'
import { statusesOf, useInternalUsesSearch } from './use-internal-uses-search'

const ALL_STATUSES = internalUseStatusSchema.options
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))
const ids = (v?: string[]) => (v?.length ? v : undefined)

/** Thứ tự giống Kiểm kho: Thời gian, Trạng thái, Người tạo, Người xuất, Loại xuất (+ Tạo mới), Người nhận. */
function FilterContent() {
  const { search, patch, reset, activeCount } = useInternalUsesSearch()
  // Toàn chuỗi → null: danh sách người tạo/nhập của mọi chi nhánh, không ngầm theo chi nhánh làm việc.
  const { branchId } = useBranchViewScope()
  const { data: staff = [] } = useInternalUseStaff(branchId)
  const { data: types = [] } = useInternalUseTypes()
  const canManage = useCanManageInternalUseTypes()
  const [manage, setManage] = useState(false)
  const statuses = statusesOf(search)
  const people = staff.map((u) => ({ value: u.id, label: u.fullName }))

  const toggleStatus = (s: (typeof ALL_STATUSES)[number], on: boolean) => {
    const next = on ? [...statuses, s] : statuses.filter((x) => x !== s)
    // Đúng mặc định thì xoá khỏi URL.
    patch({ statuses: sameSet(next, DEFAULT_IU_STATUSES) ? undefined : next })
  }

  return (
    <div data-tour='internal-uses-filters' className='space-y-3'>
      <div className='flex items-center justify-between'>
        <span className='text-sm font-semibold'>Bộ lọc</span>
        {activeCount > 0 && (
          <Button variant='link' size='sm' className='h-auto p-0' onClick={reset}>Bỏ lọc ({activeCount})</Button>
        )}
      </div>
      <DocDateFilterSection title='Thời gian' value={search} onChange={patch} />
      <FilterSection title='Trạng thái' active={Boolean(search.statuses)}>
        <div className='space-y-2'>
          {ALL_STATUSES.map((s) => (
            <Label key={s} className='flex items-center gap-2 font-normal'>
              <Checkbox checked={statuses.includes(s)} onCheckedChange={(v) => toggleStatus(s, v === true)} />
              {INTERNAL_USE_STATUS_LABELS[s]}
            </Label>
          ))}
        </div>
      </FilterSection>
      <FilterSection title='Người tạo' active={Boolean(search.createdBy?.length)}>
        <MultiSelectFilter placeholder='Chọn người tạo' options={people} value={search.createdBy ?? []} onChange={(v) => patch({ createdBy: ids(v) })} />
      </FilterSection>
      <FilterSection title='Người xuất dùng nội bộ' active={Boolean(search.issuerIds?.length)}>
        <MultiSelectFilter placeholder='Chọn người xuất' options={people} value={search.issuerIds ?? []} onChange={(v) => patch({ issuerIds: ids(v) })} />
      </FilterSection>
      <FilterSection
        title='Loại xuất'
        active={Boolean(search.typeIds?.length)}
        action={canManage && <Button variant='link' size='sm' className='h-auto p-0' onClick={() => setManage(true)}>Tạo mới</Button>}
      >
        <MultiSelectFilter
          placeholder='Chọn loại xuất'
          options={types.map((t) => ({ value: t.id, label: t.name }))}
          value={search.typeIds ?? []}
          onChange={(v) => patch({ typeIds: ids(v) })}
        />
      </FilterSection>
      <FilterSection title='Người nhận' active={Boolean(search.receiverIds?.length)}>
        <MultiSelectFilter placeholder='Chọn người nhận' options={people} value={search.receiverIds ?? []} onChange={(v) => patch({ receiverIds: ids(v) })} />
      </FilterSection>
      <InternalUseTypeManagerDialog open={manage} onOpenChange={setManage} />
    </div>
  )
}

/** Cột lọc trái của danh sách phiếu xuất dùng nội bộ. */
export function InternalUsesFilterPanel() {
  return (
    <DocFilterAside storageKey='internal-uses-filter-collapsed'>
      <FilterContent />
    </DocFilterAside>
  )
}
