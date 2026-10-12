import type { ReactNode } from 'react'
import { useBranches } from '@/api/hooks/use-branches'
import { usePriceBookSellers } from '@/api/hooks/use-price-books'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { MultiSelectFilter } from '@/features/drugs/components/products-filter-multi-select'
import type { PriceBookFormValues } from './price-book-form-values'

type Props = { values: PriceBookFormValues; set: (patch: Partial<PriceBookFormValues>) => void }

function Scope({ title, mode, onMode, allLabel, someLabel, children }: {
  title: string
  mode: 'all' | 'some'
  onMode: (m: 'all' | 'some') => void
  allLabel: string
  someLabel: string
  children: ReactNode
}) {
  return (
    <section className='space-y-2 rounded-md border p-4'>
      <h4 className='text-sm font-semibold'>{title}</h4>
      <RadioGroup value={mode} onValueChange={(m) => onMode(m as 'all' | 'some')} className='space-y-2'>
        <Label className='flex items-center gap-2 font-normal'><RadioGroupItem value='all' /> {allLabel}</Label>
        <Label className='flex items-center gap-2 font-normal'><RadioGroupItem value='some' /> {someLabel}</Label>
      </RadioGroup>
      {mode === 'some' && <div className='ms-6'>{children}</div>}
    </section>
  )
}

/** Tab Phạm vi áp dụng: chi nhánh + người tạo giao dịch (bỏ nhóm khách hàng — app chưa có). */
export function PriceBookDialogScopeTab({ values: v, set }: Props) {
  const { data: branches = [] } = useBranches()
  const { data: sellers = [] } = usePriceBookSellers()
  return (
    <div className='space-y-4'>
      <Scope
        title='Chi nhánh'
        mode={v.branchMode}
        onMode={(branchMode) => set({ branchMode })}
        allLabel='Toàn hệ thống'
        someLabel='Chi nhánh cụ thể'
      >
        <MultiSelectFilter
          placeholder='Chọn chi nhánh'
          options={branches.map((b) => ({ value: b.id, label: b.name }))}
          value={v.branchIds}
          onChange={(ids) => set({ branchIds: ids ?? [] })}
        />
      </Scope>
      <Scope
        title='Người tạo giao dịch'
        mode={v.userMode}
        onMode={(userMode) => set({ userMode })}
        allLabel='Tất cả'
        someLabel='Người tạo giao dịch cụ thể'
      >
        <MultiSelectFilter
          placeholder='Chọn nhân viên'
          options={sellers.map((u) => ({ value: u.id, label: u.fullName }))}
          value={v.userIds}
          onChange={(ids) => set({ userIds: ids ?? [] })}
        />
      </Scope>
    </div>
  )
}
