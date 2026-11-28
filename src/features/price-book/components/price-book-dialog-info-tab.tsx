import type { ReactNode } from 'react'
import { PRICE_BASE_LABELS, type PriceBook } from '@/api/contract'
import { DateTimeInput } from '@/components/date-time-input'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { PriceBookFormValues } from './price-book-form-values'

type Props = {
  values: PriceBookFormValues
  set: (patch: Partial<PriceBookFormValues>) => void
  /** Các bảng khác (không gồm bảng đang sửa) — làm giá gốc công thức. */
  otherBooks: PriceBook[]
  /** Số hàng đang có trong bảng (chế độ sửa). */
  itemCount?: number
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className='space-y-3 rounded-md border p-4'>
      <div>
        <h4 className='text-sm font-semibold'>{title}</h4>
        {hint && <p className='text-muted-foreground text-xs'>{hint}</p>}
      </div>
      {children}
    </section>
  )
}

/** Tab Thông tin: tên, hiệu lực, công thức, quy tắc khi thu ngân lên đơn (theo KiotViet). */
export function PriceBookDialogInfoTab({ values: v, set, otherBooks, itemCount }: Props) {
  const allowOutside = v.policy !== 'block'
  const setFormula = (patch: Partial<PriceBookFormValues['formula']>) => set({ formula: { ...v.formula, ...patch } })
  return (
    <div className='space-y-4'>
      <div className='space-y-1.5'>
        <Label htmlFor='pb-name'>Tên bảng giá</Label>
        <Input id='pb-name' autoFocus placeholder='Nhập tên bảng giá' value={v.name} onChange={(e) => set({ name: e.target.value })} />
      </div>
      <Section title='Hiệu lực'>
        <div className='grid grid-cols-[auto_1fr_auto_1fr] items-center gap-2'>
          <span className='text-muted-foreground text-sm'>Từ</span>
          <DateTimeInput aria-label='Hiệu lực từ' max={v.endAt || undefined} value={v.startAt} onChange={(startAt) => set({ startAt })} />
          <span className='text-muted-foreground text-sm'>đến</span>
          <DateTimeInput aria-label='Hiệu lực đến' min={v.startAt || undefined} value={v.endAt} onChange={(endAt) => set({ endAt })} />
        </div>
        <RadioGroup value={v.status} onValueChange={(s) => set({ status: s as 'active' | 'inactive' })} className='flex gap-6 border-t pt-3'>
          <Label className='flex items-center gap-2 font-normal'><RadioGroupItem value='active' /> Áp dụng</Label>
          <Label className='flex items-center gap-2 font-normal'><RadioGroupItem value='inactive' /> Chưa áp dụng</Label>
        </RadioGroup>
      </Section>
      <Section title='Công thức giá' hint='Tạo công thức dựa trên giá vốn, giá nhập hoặc giá bán ở các bảng giá khác'>
        <Label className='flex items-center gap-2 font-normal'>
          <Checkbox checked={v.useFormula} onCheckedChange={(c) => set({ useFormula: !!c })} /> Dùng công thức
        </Label>
        {v.useFormula && (
          <div className='flex flex-wrap items-center gap-2'>
            <span className='text-sm'>Giá mới =</span>
            <Select value={v.formula.base} onValueChange={(base) => setFormula({ base })}>
              <SelectTrigger className='w-48' aria-label='Giá gốc'><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(PRICE_BASE_LABELS).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}
                {otherBooks.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={v.formula.op} onValueChange={(op) => setFormula({ op: op as '+' | '-' })}>
              <SelectTrigger className='w-16' aria-label='Cộng hoặc trừ'><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value='+'>+</SelectItem>
                <SelectItem value='-'>−</SelectItem>
              </SelectContent>
            </Select>
            <Input
              inputMode='decimal'
              aria-label='Giá trị công thức'
              className='w-28 text-end'
              placeholder='0'
              value={v.formula.amount}
              onChange={(e) => setFormula({ amount: e.target.value.replace(/[^\d.]/g, '') })}
            />
            <Select value={v.formula.unit} onValueChange={(unit) => setFormula({ unit: unit as 'vnd' | '%' })}>
              <SelectTrigger className='w-20' aria-label='Đơn vị công thức'><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value='vnd'>VND</SelectItem>
                <SelectItem value='%'>%</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        {v.useFormula && !!itemCount && (
          <Label className='flex items-center gap-2 font-normal'>
            <Checkbox checked={v.reapplyFormula} onCheckedChange={(c) => set({ reapplyFormula: !!c })} />
            Áp dụng lại công thức cho {itemCount} hàng đã có trong bảng
          </Label>
        )}
      </Section>
      <Section title='Khi thu ngân lên đơn với bảng giá này'>
        <RadioGroup
          value={allowOutside ? 'allow' : 'block'}
          onValueChange={(m) => set({ policy: m === 'block' ? 'block' : 'allow' })}
          className='space-y-2'
        >
          <Label className='flex items-center gap-2 font-normal'>
            <RadioGroupItem value='allow' /> Được phép thêm hàng hóa không có trong bảng giá
          </Label>
          {allowOutside && (
            <Label className='ms-6 flex items-center gap-2 font-normal'>
              <Checkbox checked={v.policy === 'warn'} onCheckedChange={(c) => set({ policy: c ? 'warn' : 'allow' })} />
              Gửi cảnh báo khi thêm hàng hóa không có trong bảng giá
            </Label>
          )}
          <Label className='flex items-center gap-2 font-normal'>
            <RadioGroupItem value='block' /> Chỉ được thêm hàng hóa có trong bảng giá này
          </Label>
        </RadioGroup>
      </Section>
    </div>
  )
}
