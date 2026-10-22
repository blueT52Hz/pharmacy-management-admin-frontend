import type { UseFormReturn } from 'react-hook-form'
import type { CreateSupplierInput, SupplierGroup } from '@/api/contract'
import { useSuppliers } from '@/api/hooks/use-suppliers'
import { BeMissingNote } from '@/components/be-missing'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

type Form = UseFormReturn<CreateSupplierInput>
type TextName = Exclude<keyof CreateSupplierInput, 'groupId'>

/** `locked`: BE chưa có trường này → ô khoá + ghi chú, giá trị không được gửi lên. */
export function TextField({ form, name, label, placeholder, required, multiline, locked }: {
  form: Form
  name: TextName
  label: string
  placeholder?: string
  required?: boolean
  multiline?: boolean
  locked?: boolean
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}{required && <span className='text-destructive'> *</span>}</FormLabel>
          <FormControl>
            {multiline
              ? <Textarea rows={2} placeholder={placeholder} disabled={locked} {...field} />
              : <Input placeholder={placeholder} disabled={locked} {...field} />}
          </FormControl>
          {locked && <BeMissingNote />}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

const NONE = '__none'

/** Select không nhận value rỗng → dùng NONE cho "Chưa có nhóm". */
export function GroupField({ form, groups, locked }: { form: Form; groups: SupplierGroup[]; locked?: boolean }) {
  return (
    <FormField
      control={form.control}
      name='groupId'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Nhóm nhà cung cấp</FormLabel>
          <Select
            value={field.value ?? NONE}
            disabled={locked}
            onValueChange={(v) => {
              field.onChange(v === NONE ? null : v)
              form.clearErrors('groupId')
            }}
          >
            <FormControl>
              <SelectTrigger className='w-full'><SelectValue placeholder='Chọn nhóm nhà cung cấp' /></SelectTrigger>
            </FormControl>
            <SelectContent>
              <SelectItem value={NONE}>Chưa có nhóm</SelectItem>
              {groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
            </SelectContent>
          </Select>
          {locked && <BeMissingNote />}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

/** Mã gợi ý chế độ BE: `NCC` + (số lớn nhất trong các mã dạng NCC### đã có + 1), đệm 3 chữ số. */
export const suggestSupplierCode = (codes: string[]) => {
  const max = codes.reduce((m, c) => Math.max(m, Number(/^NCC(\d+)$/i.exec(c)?.[1] ?? 0)), 0)
  return `NCC${String(max + 1).padStart(3, '0')}`
}

/** Ô Mã chế độ BE: bắt buộc (server không tự sinh), placeholder gợi ý mã kế tiếp. */
export function BeCodeField({ form }: { form: Form }) {
  const { data: suppliers = [] } = useSuppliers()
  return (
    <TextField form={form} name='code' label='Mã nhà cung cấp' required
      placeholder={suggestSupplierCode(suppliers.map((s) => s.code))} />
  )
}

/** Tiêu đề mục trong form (KiotViet: Địa chỉ / Nhóm NCC, ghi chú / Thông tin xuất hóa đơn). */
export const FormSectionTitle = ({ children }: { children: string }) => (
  <p className='border-t pt-3 text-sm font-semibold'>{children}</p>
)
