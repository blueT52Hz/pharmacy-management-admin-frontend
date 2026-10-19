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
import type { UnitFormValues } from './unit-form-schema'

/** Các ô của form đơn vị tính (dùng chung cho tạo và sửa). */
export function UnitFormFields({ control }: { control: Control<UnitFormValues> }) {
  return (
    <>
      <FormField
        control={control}
        name='code'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Mã đơn vị *</FormLabel>
            <FormControl>
              <Input placeholder='VIEN' {...field} />
            </FormControl>
            <FormDescription>Tự viết hoa; chỉ chữ không dấu, số, - và _</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name='name'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Tên đơn vị *</FormLabel>
            <FormControl>
              <Input placeholder='Viên' {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name='note'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Ghi chú</FormLabel>
            <FormControl>
              <Textarea rows={3} placeholder='Ghi chú thêm (không bắt buộc)' {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  )
}
