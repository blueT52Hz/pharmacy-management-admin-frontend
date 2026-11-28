import type { Control } from 'react-hook-form'
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ManufacturerCountryCombobox } from './manufacturer-country-combobox'
import type { ManufacturerFormValues } from './manufacturer-form-schema'

/** Ô nhập một dòng (nửa hàng); địa chỉ và ghi chú là textarea chiếm cả hàng. */
const INPUT_FIELDS = [
  { name: 'code', label: 'Mã nhà sản xuất', placeholder: 'Tự sinh (NSX…)', hint: 'Để trống để hệ thống tự sinh. Tự viết hoa; chỉ chữ không dấu, số, - và _' },
  { name: 'name', label: 'Tên nhà sản xuất *', placeholder: 'Dược Hậu Giang' },
] as const

const TEXT_FIELDS = [
  { name: 'address', label: 'Địa chỉ', placeholder: '288 Nguyễn Văn Cừ, Ninh Kiều, Cần Thơ' },
  { name: 'note', label: 'Ghi chú', placeholder: 'Ghi chú thêm (không bắt buộc)' },
] as const

/** Các ô của form nhà sản xuất (dùng chung cho tạo và sửa). */
export function ManufacturerFormFields({ control }: { control: Control<ManufacturerFormValues> }) {
  return (
    <>
      {INPUT_FIELDS.map((f) => (
        <FormField
          key={f.name}
          control={control}
          name={f.name}
          render={({ field }) => (
            <FormItem>
              <FormLabel>{f.label}</FormLabel>
              <FormControl>
                <Input placeholder={f.placeholder} {...field} />
              </FormControl>
              {'hint' in f && <FormDescription>{f.hint}</FormDescription>}
              <FormMessage />
            </FormItem>
          )}
        />
      ))}
      <FormField
        control={control}
        name='country'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Quốc gia</FormLabel>
            <ManufacturerCountryCombobox value={field.value} onChange={field.onChange} />
            <FormMessage />
          </FormItem>
        )}
      />
      {TEXT_FIELDS.map((f) => (
        <FormField
          key={f.name}
          control={control}
          name={f.name}
          render={({ field }) => (
            <FormItem className='sm:col-span-2'>
              <FormLabel>{f.label}</FormLabel>
              <FormControl>
                <Textarea rows={2} placeholder={f.placeholder} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      ))}
    </>
  )
}
