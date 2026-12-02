import { useBranches } from '@/api/hooks/use-branches'
import { isRealDomain } from '@/api/real-domains'
import { useBranchStore } from '@/stores/branch-store'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { FilterSection } from '@/features/drugs/components/products-filter-sections'

/**
 * "Chi nhánh đang xem" (bản BE). Khách là hồ sơ dùng chung toàn chuỗi; nhóm, ghi chú, tổng bán luôn tính theo MỘT
 * chi nhánh (hoặc toàn chuỗi). value: undefined = chi nhánh đang làm việc, 'all' = toàn chuỗi, còn lại = id chi nhánh.
 * Chỉ hiện khi tài khoản có nhiều hơn một chi nhánh (nhân viên chi nhánh bị khoá vào chi nhánh mình).
 */
export function CustomerBranchFilterSection({ value, onChange }: { value?: string; onChange: (v?: string) => void }) {
  const { data: branches = [] } = useBranches()
  const workingBranchId = useBranchStore((s) => s.selectedBranchId)
  if (!isRealDomain('customer') || branches.length <= 1) return null

  const current = value ?? workingBranchId ?? 'all'
  return (
    <FilterSection title='Chi nhánh' active={Boolean(value)}>
      <RadioGroup
        value={current}
        // Chọn lại chi nhánh đang làm việc = về mặc định (bỏ khỏi URL).
        onValueChange={(v) => onChange(v === workingBranchId ? undefined : v)}
        className='space-y-1'
      >
        <Label className='flex items-center gap-2 font-normal'>
          <RadioGroupItem value='all' /> Toàn chuỗi
        </Label>
        {branches.map((b) => (
          <Label key={b.id} className='flex items-center gap-2 font-normal'>
            <RadioGroupItem value={b.id} /> {b.name}
          </Label>
        ))}
      </RadioGroup>
    </FilterSection>
  )
}
