import { useState } from 'react'
import { INTERNAL_USE_STATUS_LABELS, internalUseStatusSchema } from '@/api/contract'
import { useInternalUseTypes } from '@/api/hooks/use-internal-use-types'
import { useInternalUseStaff } from '@/api/hooks/use-internal-uses'
import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { useBranchStore } from '@/stores/branch-store'
import { BeMissingNote } from '@/components/be-missing'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const { data: staff = [] } = useInternalUseStaff(branchId)
  const { data: types = [] } = useInternalUseTypes()
  const canManage = useCan('stock-adjustment:create')
  const [manage, setManage] = useState(false)
  const real = isRealDomain('internal-use')
  // BE lọc một trạng thái (R16): không chọn = tất cả, nên không ngầm tick mặc định.
  const statuses = real ? (search.statuses ?? []) : statusesOf(search)
  const people = staff.map((u) => ({ value: u.id, label: u.fullName }))
  /** Bộ lọc BE chưa có: ô khoá + ghi chú. */
  const locked = (placeholder: string) => (
    <>
      <Input className='h-8' disabled placeholder={placeholder} />
      <BeMissingNote />
    </>
  )

  const toggleStatus = (s: (typeof ALL_STATUSES)[number], on: boolean) => {
    if (real) return patch({ statuses: on ? [s] : [] })
    const next = on ? [...statuses, s] : statuses.filter((x) => x !== s)
    // Đúng mặc định thì xoá khỏi URL.
    patch({ statuses: sameSet(next, DEFAULT_IU_STATUSES) ? undefined : next })
  }

  return (
    <div className='space-y-3'>
      <div className='flex items-center justify-between'>
        <span className='text-sm font-semibold'>Bộ lọc</span>
        {activeCount > 0 && (
          <Button variant='link' size='sm' className='h-auto p-0' onClick={reset}>Bỏ lọc ({activeCount})</Button>
        )}
      </div>
      <DocDateFilterSection title={real ? 'Ngày lập phiếu' : 'Thời gian'} value={search} onChange={patch} />
      <FilterSection title={real ? 'Trạng thái (chọn một)' : 'Trạng thái'} active={Boolean(search.statuses)}>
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
        {real ? locked('Chọn người tạo') : <MultiSelectFilter placeholder='Chọn người tạo' options={people} value={search.createdBy ?? []} onChange={(v) => patch({ createdBy: ids(v) })} />}
      </FilterSection>
      <FilterSection title='Người xuất dùng nội bộ' active={Boolean(search.issuerIds?.length)}>
        {real ? locked('Chọn người xuất') : <MultiSelectFilter placeholder='Chọn người xuất' options={people} value={search.issuerIds ?? []} onChange={(v) => patch({ issuerIds: ids(v) })} />}
      </FilterSection>
      <FilterSection
        title='Loại xuất'
        active={Boolean(search.typeIds?.length)}
        // BE không có loại xuất → không có nút quản lý.
        action={canManage && !real && <Button variant='link' size='sm' className='h-auto p-0' onClick={() => setManage(true)}>Tạo mới</Button>}
      >
        {real ? locked('Chọn loại xuất') : (
          <MultiSelectFilter
            placeholder='Chọn loại xuất'
            options={types.map((t) => ({ value: t.id, label: t.name }))}
            value={search.typeIds ?? []}
            onChange={(v) => patch({ typeIds: ids(v) })}
          />
        )}
      </FilterSection>
      <FilterSection title='Người nhận' active={Boolean(search.receiverIds?.length)}>
        {real ? locked('Chọn người nhận') : <MultiSelectFilter placeholder='Chọn người nhận' options={people} value={search.receiverIds ?? []} onChange={(v) => patch({ receiverIds: ids(v) })} />}
      </FilterSection>
      {!real && <InternalUseTypeManagerDialog open={manage} onOpenChange={setManage} />}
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
