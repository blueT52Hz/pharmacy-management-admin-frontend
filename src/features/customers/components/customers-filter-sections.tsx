import { useCustomerCreators } from '@/api/hooks/use-customers'
import { VN_PROVINCES } from '@/lib/vn-provinces'
import { cn } from '@/lib/utils'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AmountInput } from '@/components/amount-input'
import { FilterSection } from '@/features/drugs/components/products-filter-sections'

const ALL = '__all'

/** Nút pill một lựa chọn như KiotViet (Tất cả · Cá nhân · Công ty). value '' = "Tất cả". */
export function PillChoice({ label, options, value, onChange }: {
  label: string
  options: { value: string; label: string }[]
  value: string
  onChange: (next: string) => void
}) {
  return (
    <div role='radiogroup' aria-label={label} className='flex flex-wrap gap-1.5'>
      {options.map((o) => {
        const on = value === o.value
        return (
          <button
            key={o.value}
            type='button'
            role='radio'
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn(
              'rounded-full border px-3 py-1 text-sm transition-colors',
              on ? 'bg-primary text-primary-foreground border-primary' : 'hover:bg-accent'
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** Cặp ô Từ/Tới + cảnh báo Từ > Tới. `tick` đổi khi Bỏ lọc → dựng lại ô, huỷ debounce đang chờ. */
export function RangeInputs({ tick, ariaPrefix, min, max, onMin, onMax }: {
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

/** Dropdown một giá trị có mục "tất cả" (ALL ↔ undefined). */
function SingleSelect({ ariaLabel, placeholder, options, value, onChange }: {
  ariaLabel: string
  placeholder: string
  options: { value: string; label: string }[]
  value?: string
  onChange: (v?: string) => void
}) {
  return (
    <Select value={value ?? ALL} onValueChange={(v) => onChange(v === ALL ? undefined : v)}>
      <SelectTrigger aria-label={ariaLabel} size='sm' className='w-full'><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{placeholder}</SelectItem>
        {options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}

/** "Người tạo": những người đã tạo KH. */
export function CreatorFilterSection({ value, onChange }: { value?: string; onChange: (v?: string) => void }) {
  const { data: creators = [] } = useCustomerCreators()
  return (
    <FilterSection title='Người tạo' active={Boolean(value)}>
      <SingleSelect ariaLabel='Lọc theo người tạo' placeholder='Chọn người tạo'
        options={creators.map((u) => ({ value: u.id, label: u.name }))} value={value} onChange={onChange} />
    </FilterSection>
  )
}

/** "Khu vực giao hàng": KH có ít nhất một địa chỉ nhận hàng ở tỉnh/thành đó. */
export function ProvinceFilterSection({ value, onChange }: { value?: string; onChange: (v?: string) => void }) {
  return (
    <FilterSection title='Khu vực giao hàng' active={Boolean(value)}>
      <SingleSelect ariaLabel='Lọc theo khu vực giao hàng' placeholder='Chọn Tỉnh/TP'
        options={VN_PROVINCES.map((p) => ({ value: p, label: p }))} value={value} onChange={onChange} />
    </FilterSection>
  )
}
