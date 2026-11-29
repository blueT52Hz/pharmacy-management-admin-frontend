import { DISPOSAL_STATUS_LABELS, disposalStatusSchema } from '@/api/contract'
import { useDisposalStaff } from '@/api/hooks/use-disposals'
import { useBranchViewScope } from '@/hooks/use-branch-view-scope'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { DocDateFilterSection } from '@/components/stock-doc/doc-date-filter-section'
import { DocFilterAside } from '@/components/stock-doc/doc-filter-aside'
import { MultiSelectFilter } from '@/features/drugs/components/products-filter-multi-select'
import { FilterSection } from '@/features/drugs/components/products-filter-sections'
import { DEFAULT_DP_STATUSES } from '../disposals-search'
import { statusesOf, useDisposalsSearch } from './use-disposals-search'

const ALL_STATUSES = disposalStatusSchema.options
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))
const ids = (v?: string[]) => (v?.length ? v : undefined)

/** Thứ tự giống Kiểm kho / Xuất dùng nội bộ: Thời gian, Trạng thái, Người tạo, Người xuất huỷ. */
function FilterContent() {
  const { search, patch, reset, activeCount } = useDisposalsSearch()
  // Toàn chuỗi → null: danh sách người tạo/nhập của mọi chi nhánh, không ngầm theo chi nhánh làm việc.
  const { branchId } = useBranchViewScope()
  const { data: staff = [] } = useDisposalStaff(branchId)
  const statuses = statusesOf(search)
  const people = staff.map((u) => ({ value: u.id, label: u.fullName }))

  const toggleStatus = (s: (typeof ALL_STATUSES)[number], on: boolean) => {
    const next = on ? [...statuses, s] : statuses.filter((x) => x !== s)
    // Đúng mặc định thì xoá khỏi URL.
    patch({ statuses: sameSet(next, DEFAULT_DP_STATUSES) ? undefined : next })
  }

  return (
    <div data-tour='disposals-filters' className='space-y-3'>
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
              {DISPOSAL_STATUS_LABELS[s]}
            </Label>
          ))}
        </div>
      </FilterSection>
      <FilterSection title='Người tạo' active={Boolean(search.createdBy?.length)}>
        <MultiSelectFilter placeholder='Chọn người tạo' options={people} value={search.createdBy ?? []} onChange={(v) => patch({ createdBy: ids(v) })} />
      </FilterSection>
      <FilterSection title='Người xuất huỷ' active={Boolean(search.issuerIds?.length)}>
        <MultiSelectFilter placeholder='Chọn người xuất huỷ' options={people} value={search.issuerIds ?? []} onChange={(v) => patch({ issuerIds: ids(v) })} />
      </FilterSection>
    </div>
  )
}

/** Cột lọc trái của danh sách phiếu xuất huỷ. */
export function DisposalsFilterPanel() {
  return (
    <DocFilterAside storageKey='disposals-filter-collapsed'>
      <FilterContent />
    </DocFilterAside>
  )
}
