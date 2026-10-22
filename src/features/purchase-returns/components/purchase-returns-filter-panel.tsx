import { PURCHASE_RETURN_STATUS_LABELS, purchaseReturnStatusSchema } from '@/api/contract'
import { usePurchaseExpenseTypes } from '@/api/hooks/use-purchase-expense-types'
import { usePurchaseReturnStaff } from '@/api/hooks/use-purchase-returns'
import { useStoreSettings } from '@/api/hooks/use-store-settings'
import { isRealDomain } from '@/api/real-domains'
import { useBranchStore } from '@/stores/branch-store'
import { BeMissingNote } from '@/components/be-missing'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { DocDateFilterSection } from '@/components/stock-doc/doc-date-filter-section'
import { DocFilterAside } from '@/components/stock-doc/doc-filter-aside'
import { MultiSelectFilter } from '@/features/drugs/components/products-filter-multi-select'
import { FilterSection } from '@/features/drugs/components/products-filter-sections'
import { DEFAULT_PR_STATUSES } from '../purchase-returns-search'
import { statusesOf, usePurchaseReturnsSearch } from './use-purchase-returns-search'

const ALL_STATUSES = purchaseReturnStatusSchema.options
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))
const ids = (v?: string[]) => (v?.length ? v : undefined)

/** Thứ tự như KiotViet: Trạng thái, Thời gian, Người tạo, Người trả, Chi phí nhập hoàn lại (khi bật). */
function FilterContent() {
  const { search, patch, reset, activeCount } = usePurchaseReturnsSearch()
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const { data: staff = [] } = usePurchaseReturnStaff(branchId)
  const { data: expenseTypes = [] } = usePurchaseExpenseTypes()
  const expensesOn = useStoreSettings().settings.purchaseExpenseEnabled
  // BE: trạng thái chọn một (BE lọc 1 giá trị); không chọn = tất cả. Người tạo / người trả / chi phí chưa lọc được.
  const real = isRealDomain('purchase-return')
  const statuses = real ? (search.statuses ?? []) : statusesOf(search)
  const people = staff.map((u) => ({ value: u.id, label: u.fullName }))
  const expenseOptions = expenseTypes.filter((t) => t.kind === 'supplier' && t.refundOnReturn).map((t) => ({ value: t.id, label: t.name }))

  const toggleStatus = (s: (typeof ALL_STATUSES)[number], on: boolean) => {
    if (real) return patch({ statuses: on ? [s] : [] })
    const next = on ? [...statuses, s] : statuses.filter((x) => x !== s)
    // Đúng mặc định → xoá khỏi URL. Bỏ hết = không lọc trạng thái.
    patch({ statuses: sameSet(next, DEFAULT_PR_STATUSES) ? undefined : next })
  }

  return (
    <div className='space-y-3'>
      <div className='flex items-center justify-between'>
        <span className='text-sm font-semibold'>Bộ lọc</span>
        {activeCount > 0 && <Button variant='link' size='sm' className='h-auto p-0' onClick={reset}>Bỏ lọc ({activeCount})</Button>}
      </div>
      <FilterSection title='Trạng thái' active={Boolean(search.statuses)}>
        <div className='space-y-2'>
          {ALL_STATUSES.map((s) => (
            <Label key={s} className='flex items-center gap-2 font-normal'>
              <Checkbox checked={statuses.includes(s)} onCheckedChange={(v) => toggleStatus(s, v === true)} />
              {PURCHASE_RETURN_STATUS_LABELS[s]}
            </Label>
          ))}
        </div>
      </FilterSection>
      <DocDateFilterSection title={real ? 'Ngày lập phiếu' : 'Thời gian'} value={search} onChange={patch} />
      <FilterSection title='Người tạo' active={Boolean(search.createdBy?.length)} beMissing={real}>
        {real ? <BeMissingNote /> : (
          <MultiSelectFilter placeholder='Chọn người tạo' options={people} value={search.createdBy ?? []} onChange={(v) => patch({ createdBy: ids(v) })} />
        )}
      </FilterSection>
      <FilterSection title='Người trả' active={Boolean(search.returnerIds?.length)} beMissing={real}>
        {real ? <BeMissingNote /> : (
          <MultiSelectFilter placeholder='Chọn người trả' options={people} value={search.returnerIds ?? []} onChange={(v) => patch({ returnerIds: ids(v) })} />
        )}
      </FilterSection>
      {expensesOn && !real && (
        <FilterSection title='Chi phí nhập hoàn lại' active={Boolean(search.expenseTypeIds?.length)}>
          <MultiSelectFilter placeholder='Chọn loại chi phí' options={expenseOptions} value={search.expenseTypeIds ?? []}
            onChange={(v) => patch({ expenseTypeIds: ids(v) })} />
        </FilterSection>
      )}
    </div>
  )
}

/** Cột lọc trái của danh sách phiếu trả hàng nhập. */
export function PurchaseReturnsFilterPanel() {
  return (
    <DocFilterAside storageKey='purchase-returns-filter-collapsed'>
      <FilterContent />
    </DocFilterAside>
  )
}
