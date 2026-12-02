import type { UseFormReturn } from 'react-hook-form'
import type { Branch, CreateCustomerInput, CustomerGroup } from '@/api/contract'
import { todayIso } from '@/lib/format-display'
import { VN_PROVINCES } from '@/lib/vn-provinces'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { DateInput } from '@/components/date-input'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

type Form = UseFormReturn<CreateCustomerInput>
type TextName = 'code' | 'name' | 'phone' | 'email' | 'address' | 'ward' | 'note' | 'companyName' | 'taxCode' | 'idNumber'

/** Select không nhận value rỗng → NONE đại diện "chưa chọn" (null hoặc ''). */
const NONE = '__none'

/** Nhãn ô + dấu * khi trường bắt buộc (Tên luôn bắt buộc; còn lại theo Thiết lập → Khách hàng). */
const FieldLabel = ({ text, required }: { text: string; required?: boolean }) => (
  <FormLabel>{text}{required && <span className='text-destructive'> *</span>}</FormLabel>
)

export function TextField({ form, name, label, placeholder, required, multiline, disabled }: {
  form: Form
  name: TextName
  label: string
  placeholder?: string
  required?: boolean
  multiline?: boolean
  disabled?: boolean
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FieldLabel text={label} required={required} />
          <FormControl>
            {multiline ? <Textarea rows={2} placeholder={placeholder} disabled={disabled} {...field} /> : <Input placeholder={placeholder} disabled={disabled} {...field} />}
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

/** Dropdown chung cho các ô chọn của form: rỗng ↔ NONE. */
function SelectField<N extends 'groupId' | 'gender' | 'province'>({ form, name, label, placeholder, noneLabel, options, toValue, required }: {
  form: Form
  name: N
  label: string
  placeholder: string
  noneLabel: string
  options: { value: string; label: string }[]
  /** NONE → giá trị rỗng của trường (null / ''); còn lại giữ nguyên. */
  toValue: (v: string | null) => CreateCustomerInput[N]
  required?: boolean
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FieldLabel text={label} required={required} />
          <Select
            value={(field.value as string | null) || NONE}
            onValueChange={(v) => {
              field.onChange(toValue(v === NONE ? null : v))
              form.clearErrors(name)
            }}
          >
            <FormControl>
              <SelectTrigger className='w-full'><SelectValue placeholder={placeholder} /></SelectTrigger>
            </FormControl>
            <SelectContent>
              <SelectItem value={NONE}>{noneLabel}</SelectItem>
              {options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

export const GroupField = ({ form, groups, required }: { form: Form; groups: CustomerGroup[]; required?: boolean }) => (
  <SelectField form={form} name='groupId' label='Nhóm khách hàng' placeholder='Chọn nhóm khách hàng' noneLabel='Chưa có nhóm'
    options={groups.map((g) => ({ value: g.id, label: g.name }))} toValue={(v) => v} required={required} />
)

export const GenderField = ({ form, required }: { form: Form; required?: boolean }) => (
  <SelectField form={form} name='gender' label='Giới tính' placeholder='Chọn giới tính' noneLabel='Chưa chọn'
    options={[{ value: 'male', label: 'Nam' }, { value: 'female', label: 'Nữ' }]}
    toValue={(v) => v as CreateCustomerInput['gender']} required={required} />
)

/** Chi nhánh sẽ liên kết khách khi TẠO - chỉ hiện cho tài khoản toàn chuỗi chưa chọn chi nhánh làm việc. */
export function BranchField({ form, branches }: { form: Form; branches: Branch[] }) {
  return (
    <FormField
      control={form.control}
      name='branchId'
      render={({ field }) => (
        <FormItem>
          <FieldLabel text='Chi nhánh' required />
          <Select value={field.value || undefined} onValueChange={(v) => { field.onChange(v); form.clearErrors('branchId') }}>
            <FormControl>
              <SelectTrigger className='w-full'><SelectValue placeholder='Chọn chi nhánh' /></SelectTrigger>
            </FormControl>
            <SelectContent>
              {branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

export const ProvinceField = ({ form }: { form: Form }) => (
  <SelectField form={form} name='province' label='Khu vực' placeholder='Chọn Tỉnh/Thành phố' noneLabel='Chưa chọn'
    options={VN_PROVINCES.map((p) => ({ value: p, label: p }))}
    toValue={(v) => (v ?? '') as CreateCustomerInput['province']} />
)

/** Ngày sinh: ô date, không chọn được ngày tương lai; rỗng → null. */
export function BirthdayField({ form, required }: { form: Form; required?: boolean }) {
  return (
    <FormField
      control={form.control}
      name='birthday'
      render={({ field }) => (
        <FormItem>
          <FieldLabel text='Sinh nhật' required={required} />
          <FormControl>
            <DateInput max={todayIso()} value={field.value ?? ''} onBlur={field.onBlur}
              onChange={(v) => field.onChange(v || null)} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

/** Loại khách hàng ở "Thông tin xuất hoá đơn": Cá nhân / Hộ kinh doanh · Doanh nghiệp. */
export function TypeField({ form }: { form: Form }) {
  return (
    <FormField
      control={form.control}
      name='type'
      render={({ field }) => (
        <FormItem className='flex flex-wrap items-center gap-x-6 gap-y-2'>
          <FormLabel>Loại khách hàng</FormLabel>
          <RadioGroup value={field.value} onValueChange={field.onChange} className='flex gap-6'>
            <Label className='flex items-center gap-2 font-normal'><RadioGroupItem value='individual' /> Cá nhân / Hộ kinh doanh</Label>
            <Label className='flex items-center gap-2 font-normal'><RadioGroupItem value='company' /> Doanh nghiệp</Label>
          </RadioGroup>
        </FormItem>
      )}
    />
  )
}

/** Tiêu đề mục trong form (KiotViet: Địa chỉ / Nhóm khách hàng, ghi chú / Thông tin xuất hóa đơn). */
export const FormSectionTitle = ({ children }: { children: string }) => (
  <p className='border-t pt-3 text-sm font-semibold'>{children}</p>
)
