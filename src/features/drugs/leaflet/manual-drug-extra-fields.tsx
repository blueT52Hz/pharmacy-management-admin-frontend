import { Badge } from '@/components/ui/badge'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cardGrid, type DrugForm } from '../components/drug-form-inputs'

type ManualTextName = 'dosageFormText' | 'shelfLife'
type ManualTextareaName =
  | 'contraindications' | 'sideEffects' | 'warnings' | 'interactions' | 'pregnancyLactation' | 'overdose'

function ManualTextField({ form, name, label, placeholder }: {
  form: DrugForm
  name: ManualTextName
  label: string
  placeholder?: string
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input {...field} value={field.value ?? ''} placeholder={placeholder} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

function ManualTextareaField({ form, name, label }: { form: DrugForm; name: ManualTextareaName; label: string }) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Textarea rows={3} {...field} value={field.value ?? ''} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

/**
 * Loại kiểm soát đặc biệt của thuốc nhập tay (`Drug.controlType`). Có giá trị thì sản phẩm luôn là thuốc kiểm soát:
 * dùng chung ô `catalogControlType` với thuốc danh mục nên công tắc "Thuốc kiểm soát đặc biệt" tự bật và khoá như cũ.
 */
function ManualControlTypeField({ form }: { form: DrugForm }) {
  return (
    <FormField
      control={form.control}
      name='catalogControlType'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Loại kiểm soát đặc biệt</FormLabel>
          <FormControl>
            <Input
              {...field}
              value={field.value ?? ''}
              placeholder='Để trống nếu không thuộc diện kiểm soát'
              onChange={(e) => {
                const value = e.target.value
                field.onChange(value.trim() ? value : undefined)
                if (value.trim()) form.setValue('isControlled', true, { shouldDirty: true })
              }}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

/**
 * Dòng trạng thái đầu thẻ "Thông tin thuốc" ở chế độ thuốc nhập tay (thay cho trạng thái liên kết danh mục).
 * Sửa: thuốc gắn nhiều sản phẩm thì nhắc sửa ở đây đổi cho tất cả.
 */
export function ManualDrugStatus({ isUpdate, sharedProductCount = 0 }: { isUpdate?: boolean; sharedProductCount?: number }) {
  return (
    <div className='space-y-1 text-xs'>
      <div className='flex flex-wrap items-center gap-2'>
        <Badge variant='secondary'>Nhập tay</Badge>
        <span className='text-muted-foreground'>
          {isUpdate
            ? 'Thuốc nhập tay sửa được; đổi số đăng ký trùng thuốc đã có sẽ được hỏi cách xử lý khi lưu.'
            : 'Thông tin thuốc lưu thành thuốc nhập tay; số đăng ký trùng thuốc đã có sẽ được hỏi cách xử lý khi lưu.'}
        </span>
      </div>
      {isUpdate && sharedProductCount > 1 && (
        <p className='text-amber-600'>Thông tin thuốc dùng chung cho {sharedProductCount} sản phẩm.</p>
      )}
    </div>
  )
}

/**
 * Các trường chỉ thuốc nhập tay có trong thẻ "Thông tin thuốc": dạng bào chế nguyên văn, hạn dùng, loại kiểm soát và
 * các mục nội dung của tờ HDSD. Công dụng / liều dùng / bảo quản ở tab Mô tả (dùng chung với sản phẩm).
 */
export function ManualDrugExtraFields({ form }: { form: DrugForm }) {
  return (
    <div className='space-y-3'>
      <div className={cardGrid}>
        <ManualTextField form={form} name='dosageFormText' label='Dạng bào chế (nguyên văn)' placeholder='VD: Viên nén bao phim' />
        <ManualTextField form={form} name='shelfLife' label='Hạn dùng' placeholder='VD: 36 tháng kể từ ngày sản xuất' />
        <ManualControlTypeField form={form} />
      </div>
      <div className='grid gap-x-6 gap-y-3 md:grid-cols-2'>
        <ManualTextareaField form={form} name='contraindications' label='Chống chỉ định' />
        <ManualTextareaField form={form} name='sideEffects' label='Tác dụng không mong muốn' />
        <ManualTextareaField form={form} name='warnings' label='Thận trọng' />
        <ManualTextareaField form={form} name='interactions' label='Tương tác thuốc' />
        <ManualTextareaField form={form} name='pregnancyLactation' label='Phụ nữ có thai và cho con bú' />
        <ManualTextareaField form={form} name='overdose' label='Quá liều' />
      </div>
    </div>
  )
}
