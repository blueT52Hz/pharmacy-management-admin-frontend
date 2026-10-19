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
import type { BranchFormValues } from './branch-form-schema'

const FIELDS = [
  { name: 'code', label: 'Mã chi nhánh *', type: 'text', placeholder: 'CN004', hint: 'Tự viết hoa; chỉ chữ không dấu, số, - và _' },
  { name: 'name', label: 'Tên chi nhánh *', type: 'text', placeholder: 'Nhà thuốc Cầu Giấy' },
  { name: 'phone', label: 'Số điện thoại *', type: 'tel', placeholder: '0241234567' },
  { name: 'email', label: 'Email', type: 'email', placeholder: 'chinhanh@nhathuoc.vn' },
  { name: 'openingHours', label: 'Giờ mở cửa', type: 'text', placeholder: '07:00 - 22:00' },
  { name: 'address', label: 'Địa chỉ *', type: 'text', placeholder: '123 Xuân Thủy, Cầu Giấy, Hà Nội', wide: true },
] as const

/** Các ô của form chi nhánh (dùng chung cho tạo và sửa). */
export function BranchFormFields({ control }: { control: Control<BranchFormValues> }) {
  return (
    <>
      {FIELDS.map((f) => (
        <FormField
          key={f.name}
          control={control}
          name={f.name}
          render={({ field }) => (
            <FormItem className={'wide' in f ? 'sm:col-span-2' : undefined}>
              <FormLabel>{f.label}</FormLabel>
              <FormControl>
                <Input type={f.type} placeholder={f.placeholder} {...field} />
              </FormControl>
              {'hint' in f && <FormDescription>{f.hint}</FormDescription>}
              <FormMessage />
            </FormItem>
          )}
        />
      ))}
    </>
  )
}
