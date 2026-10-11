import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'

export type CheckboxOption = {
  value: string
  label: string
  description?: string
  /** Có lý do = không tick được (VD vai trò vượt quyền). */
  disabledReason?: string
}

type Props = {
  idPrefix: string
  options: CheckboxOption[]
  value: string[]
  onChange: (next: string[]) => void
  emptyText: string
}

/** Danh sách checkbox dùng chung cho chọn vai trò và chọn chi nhánh. */
export function CheckboxListField({ idPrefix, options, value, onChange, emptyText }: Props) {
  if (options.length === 0) {
    return <p className='text-sm text-muted-foreground'>{emptyText}</p>
  }
  return (
    <div className='max-h-48 space-y-2 overflow-y-auto rounded-md border p-3'>
      {options.map((o) => {
        const id = `${idPrefix}-${o.value}`
        const checked = value.includes(o.value)
        const hint = o.disabledReason ?? o.description
        return (
          <div key={o.value} className='flex items-start gap-2'>
            <Checkbox
              id={id}
              checked={checked}
              // Đã tick sẵn thì vẫn cho bỏ tick, kể cả khi bị khoá.
              disabled={!!o.disabledReason && !checked}
              onCheckedChange={(v) =>
                onChange(v === true ? [...value, o.value] : value.filter((x) => x !== o.value))
              }
              className='mt-0.5'
            />
            <Label htmlFor={id} className='flex flex-col items-start gap-0 font-normal'>
              <span className='font-medium'>{o.label}</span>
              {hint && <span className='text-xs text-muted-foreground'>{hint}</span>}
            </Label>
          </div>
        )
      })}
    </div>
  )
}
