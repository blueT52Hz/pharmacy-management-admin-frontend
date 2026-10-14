import type { UseFormReturn } from 'react-hook-form'
import type { CreateSupplierInput, SupplierGroup } from '@/api/contract'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

type Form = UseFormReturn<CreateSupplierInput>
type TextName = Exclude<keyof CreateSupplierInput, 'groupId'>

export function TextField({ form, name, label, placeholder, required, multiline }: {
  form: Form
  name: TextName
  label: string
  placeholder?: string
  required?: boolean
  multiline?: boolean
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}{required && <span className='text-destructive'> *</span>}</FormLabel>
          <FormControl>
            {multiline ? <Textarea rows={2} placeholder={placeholder} {...field} /> : <Input placeholder={placeholder} {...field} />}
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

const NONE = '__none'

/** Select không nhận value rỗng → dùng NONE cho "Chưa có nhóm". */
export function GroupField({ form, groups }: { form: Form; groups: SupplierGroup[] }) {
  return (
    <FormField
      control={form.control}
      name='groupId'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Nhóm nhà cung cấp</FormLabel>
          <Select
            value={field.value ?? NONE}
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
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

/** Tiêu đề mục trong form (KiotViet: Địa chỉ / Nhóm NCC, ghi chú / Thông tin xuất hóa đơn). */
export const FormSectionTitle = ({ children }: { children: string }) => (
  <p className='border-t pt-3 text-sm font-semibold'>{children}</p>
)
