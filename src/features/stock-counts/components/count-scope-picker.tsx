import { useState } from 'react'
import {
  STOCK_COUNT_SCOPE_LABELS,
  type DrugWithUnits,
  type DrugCategory,
  type StockCountScope,
} from '@/api/contract'
import { containsVi } from '@/lib/text'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

export type ScopeValue = {
  scope: StockCountScope
  categoryIds: string[]
  drugIds: string[]
}

type Props = {
  value: ScopeValue
  onChange: (v: ScopeValue) => void
  categories: DrugCategory[]
  drugs: DrugWithUnits[]
  invalid?: boolean
}

const SCOPES: StockCountScope[] = ['all', 'category', 'drugs']

const toggle = (xs: string[], id: string) =>
  xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]

/** Chọn phạm vi kiểm: toàn bộ / theo nhóm (nhiều nhóm) / chọn thuốc (nhiều thuốc, tìm không dấu). */
export function CountScopePicker({ value, onChange, categories, drugs, invalid }: Props) {
  const [q, setQ] = useState('')
  const shownDrugs = drugs.filter(
    (d) => !q.trim() || containsVi(d.name, q) || containsVi(d.code, q)
  )

  return (
    <div className='space-y-3'>
      <RadioGroup
        value={value.scope}
        onValueChange={(v) => onChange({ ...value, scope: v as StockCountScope })}
        className='flex flex-wrap gap-4'
      >
        {SCOPES.map((s) => (
          <div key={s} className='flex items-center gap-2'>
            <RadioGroupItem value={s} id={`scope-${s}`} />
            <Label htmlFor={`scope-${s}`}>{STOCK_COUNT_SCOPE_LABELS[s]}</Label>
          </div>
        ))}
      </RadioGroup>

      {value.scope === 'category' && (
        <div
          className='max-h-48 space-y-2 overflow-y-auto rounded-md border p-3'
          aria-invalid={invalid}
        >
          {categories.map((c) => (
            <Label key={c.id} className='flex items-center gap-2 font-normal'>
              <Checkbox
                checked={value.categoryIds.includes(c.id)}
                onCheckedChange={() =>
                  onChange({ ...value, categoryIds: toggle(value.categoryIds, c.id) })
                }
              />
              {c.name}
            </Label>
          ))}
        </div>
      )}

      {value.scope === 'drugs' && (
        <div className='space-y-2 rounded-md border p-3' aria-invalid={invalid}>
          <Input
            placeholder='Tìm thuốc theo tên, mã...'
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className='h-8'
          />
          <div className='max-h-48 space-y-2 overflow-y-auto'>
            {shownDrugs.map((d) => (
              <Label key={d.id} className='flex items-center gap-2 font-normal'>
                <Checkbox
                  checked={value.drugIds.includes(d.id)}
                  onCheckedChange={() =>
                    onChange({ ...value, drugIds: toggle(value.drugIds, d.id) })
                  }
                />
                <span className='text-muted-foreground font-mono text-xs'>{d.code}</span>
                {d.name}
              </Label>
            ))}
            {shownDrugs.length === 0 && (
              <p className='text-muted-foreground text-sm'>Không tìm thấy thuốc nào</p>
            )}
          </div>
          <p className='text-muted-foreground text-xs'>Đã chọn {value.drugIds.length} thuốc</p>
        </div>
      )}
    </div>
  )
}
