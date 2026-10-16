import { useBranches } from '@/api/hooks/use-branches'
import { useBranchStore } from '@/stores/branch-store'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { FilterSection } from '@/features/drugs/components/products-filter-sections'

/**
 * "Chi nhánh" — chỉ hiện khi bật "Quản lý KH theo chi nhánh" (KiotViet: xem KH chi nhánh khác nếu được phân quyền).
 * value: undefined = chi nhánh đang làm việc, 'all' = mọi chi nhánh truy cập được, còn lại id phân cách dấu phẩy.
 * Bỏ chọn hết → về mặc định (chi nhánh đang làm việc).
 */
export function CustomerBranchFilterSection({ value, onChange }: { value?: string; onChange: (v?: string) => void }) {
  const { data: branches = [] } = useBranches()
  const workingBranchId = useBranchStore((s) => s.selectedBranchId)
  const all = value === 'all'
  const picked = all ? branches.map((b) => b.id) : value ? value.split(',') : workingBranchId ? [workingBranchId] : []

  const toggle = (id: string, on: boolean) => {
    const next = on ? [...new Set([...picked, id])] : picked.filter((x) => x !== id)
    if (next.length === 0) return onChange(undefined)
    // Chọn đủ mọi chi nhánh = "Tất cả"; đúng một chi nhánh đang làm việc = mặc định.
    if (next.length === branches.length && branches.length > 1) return onChange('all')
    if (next.length === 1 && next[0] === workingBranchId) return onChange(undefined)
    onChange(next.join(','))
  }

  if (branches.length <= 1) return null
  return (
    <FilterSection title='Chi nhánh' active={Boolean(value)}>
      <div className='space-y-2'>
        <Label className='flex items-center gap-2 font-normal'>
          <Checkbox checked={all} onCheckedChange={(v) => onChange(v === true ? 'all' : undefined)} />
          Tất cả chi nhánh
        </Label>
        {branches.map((b) => (
          <Label key={b.id} className='flex items-center gap-2 font-normal'>
            <Checkbox checked={picked.includes(b.id)} onCheckedChange={(v) => toggle(b.id, v === true)} />
            {b.name}
          </Label>
        ))}
      </div>
    </FilterSection>
  )
}
