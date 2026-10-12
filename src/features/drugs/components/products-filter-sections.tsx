import type { ReactNode } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

/** Khối có tiêu đề trong panel lọc. */
export function FilterSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className='space-y-2 border-b pb-3 last:border-b-0'>
      <h4 className='text-sm font-semibold'>{title}</h4>
      {children}
    </section>
  )
}

/** Nhiều lựa chọn (checkbox). */
export function CheckList<T extends string>({ options, value, onChange }: {
  options: { value: T; label: string }[]
  value: T[]
  onChange: (next: T[] | undefined) => void
}) {
  return (
    <div className='space-y-1.5'>
      {options.map((o) => (
        <Label key={o.value} className='flex items-center gap-2 font-normal'>
          <Checkbox
            checked={value.includes(o.value)}
            onCheckedChange={(v) => {
              const next = v ? [...value, o.value] : value.filter((x) => x !== o.value)
              onChange(next.length ? next : undefined)
            }}
          />
          {o.label}
        </Label>
      ))}
    </div>
  )
}

/** Một lựa chọn (radio). value '' = "Tất cả". */
export function RadioList({ options, value, onChange }: {
  options: { value: string; label: string }[]
  value: string
  onChange: (next: string) => void
}) {
  return (
    <RadioGroup value={value} onValueChange={onChange} className='gap-1.5'>
      {options.map((o) => (
        <Label key={o.value} className='flex items-center gap-2 font-normal'>
          <RadioGroupItem value={o.value} />
          {o.label}
        </Label>
      ))}
    </RadioGroup>
  )
}
