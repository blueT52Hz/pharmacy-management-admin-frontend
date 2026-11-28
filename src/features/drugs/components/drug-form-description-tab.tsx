import { BeMissingNote } from '@/components/be-missing'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Textarea } from '@/components/ui/textarea'
import { isBeMissingName } from './be-missing-field'
import type { DrugForm } from './drug-form-inputs'

type TextareaName = 'description' | 'orderNote' | 'indications' | 'dosageNote' | 'storageNote'

/** Một textarea của tab Mô tả. Trường BE chưa có (chế độ BE) bị khoá + ghi chú, không gửi lên. */
function TextareaField({ form, name, label, rows, placeholder }: {
  form: DrugForm
  name: TextareaName
  label: string
  rows: number
  placeholder: string
}) {
  const beMissing = isBeMissingName(name)
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Textarea
              rows={rows}
              placeholder={placeholder}
              {...field}
              value={field.value ?? ''}
              disabled={beMissing}
            />
          </FormControl>
          <FormMessage />
          {beMissing && <BeMissingNote />}
        </FormItem>
      )}
    />
  )
}

/**
 * Tab "Mô tả": mô tả + ghi chú đặt hàng (YAGNI rich text — spec §2), cộng 3 trường BE có:
 * công dụng, liều dùng, bảo quản.
 */
export function DrugFormDescriptionTab({ form }: { form: DrugForm }) {
  return (
    <div className='space-y-4'>
      <TextareaField form={form} name='description' label='Mô tả' rows={8} placeholder='Công dụng, cách dùng, lưu ý bảo quản...' />
      <TextareaField form={form} name='orderNote' label='Ghi chú đặt hàng' rows={4} placeholder='Ghi chú khi đặt hàng nhà cung cấp...' />
      <div className='grid items-start gap-4 md:grid-cols-3'>
        <TextareaField form={form} name='indications' label='Công dụng' rows={4} placeholder='Chỉ định, công dụng chính...' />
        <TextareaField form={form} name='dosageNote' label='Liều dùng' rows={4} placeholder='Liều dùng, cách dùng...' />
        <TextareaField form={form} name='storageNote' label='Bảo quản' rows={4} placeholder='Điều kiện bảo quản...' />
      </div>
    </div>
  )
}
