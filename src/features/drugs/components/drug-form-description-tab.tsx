import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Textarea } from '@/components/ui/textarea'
import type { DrugForm } from './drug-form-inputs'

/** Tab "Mô tả": 2 textarea (YAGNI rich text — spec §2). */
export function DrugFormDescriptionTab({ form }: { form: DrugForm }) {
  return (
    <div className='space-y-4'>
      <FormField
        control={form.control}
        name='description'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Mô tả</FormLabel>
            <FormControl>
              <Textarea rows={8} placeholder='Công dụng, cách dùng, lưu ý bảo quản...' {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name='orderNote'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Ghi chú đặt hàng</FormLabel>
            <FormControl>
              <Textarea rows={4} placeholder='Ghi chú khi đặt hàng nhà cung cấp...' {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  )
}
