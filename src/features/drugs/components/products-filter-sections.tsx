import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { BeMissing } from '@/components/be-missing'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

/**
 * Thẻ có tiêu đề trong panel lọc (như kv-card của KiotViet); chấm xanh khi đang lọc. `action` nằm bên phải tiêu đề.
 * `beMissing` (chế độ BE, BE chưa hỗ trợ lọc này): nhãn đỏ gạch ngang, nội dung mờ và không thao tác được.
 */
export function FilterSection({ title, active, action, beMissing, children }: {
  title: string
  active?: boolean
  action?: ReactNode
  beMissing?: boolean
  children: ReactNode
}) {
  return (
    <section className='bg-card space-y-2 rounded-lg border p-3'>
      <div className='flex items-center justify-between gap-2'>
        <h4 className='text-sm font-semibold'>
          {beMissing ? <BeMissing>{title}</BeMissing> : title}
          {active && <span aria-label='Đang lọc' className='bg-primary ms-1.5 inline-block size-1.5 rounded-full align-middle' />}
        </h4>
        {action}
      </div>
      {/* inert chặn cả chuột lẫn bàn phím lên mọi loại điều khiển bên trong (Select, combobox, input). */}
      {beMissing ? <div inert className='space-y-2 opacity-50'>{children}</div> : children}
    </section>
  )
}

/** Một lựa chọn dạng radio. value '' = "Tất cả". `inline` xếp ngang (Tất cả / Có / Không). */
export function RadioList({ options, value, onChange, inline }: {
  options: { value: string; label: string }[]
  value: string
  onChange: (next: string) => void
  inline?: boolean
}) {
  return (
    <RadioGroup
      value={value}
      onValueChange={onChange}
      className={cn(inline ? 'flex flex-wrap gap-x-3 gap-y-1.5' : 'gap-1.5')}
    >
      {options.map((o) => (
        <Label key={o.value} className='flex items-center gap-2 font-normal'>
          <RadioGroupItem value={o.value} />
          {o.label}
        </Label>
      ))}
    </RadioGroup>
  )
}

/** Một lựa chọn dạng dropdown (Tồn kho, Trạng thái). */
export function SelectFilter({ options, value, onChange, ariaLabel }: {
  options: { value: string; label: string }[]
  value: string
  onChange: (next: string) => void
  ariaLabel: string
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={ariaLabel} size='sm' className='w-full'><SelectValue /></SelectTrigger>
      <SelectContent>
        {options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}
