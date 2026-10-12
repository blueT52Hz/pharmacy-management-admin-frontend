import type { DrugCategory } from '@/api/contract'
import { buildCategoryTree, flattenTree } from '@/lib/category-tree'
import { DrugFormImageField } from './drug-form-image-field'
import { RequiredSelectField, TextField, type DrugForm } from './drug-form-inputs'

/**
 * Khối đầu form như KiotViet: trái là Mã hàng | Mã vạch, Tên (cả hàng), Tên viết tắt | Nhóm hàng;
 * phải là khung ảnh.
 */
export function DrugFormFields({ form, categories }: { form: DrugForm; categories: DrugCategory[] }) {
  // Thụt lề bằng depth (padding trong danh sách) để ô đã chọn hiện tên sạch.
  const options = flattenTree(buildCategoryTree(categories)).map((c) => ({
    value: c.id,
    label: c.name,
    depth: c.depth,
  }))
  const isDrug = form.watch('type') === 'drug'
  return (
    <div className='flex flex-col-reverse gap-5 md:flex-row'>
      <div className='grid min-w-0 flex-1 gap-x-6 gap-y-3 sm:grid-cols-2'>
        <TextField form={form} name='code' label='Mã hàng' placeholder='Tự động' />
        <TextField form={form} name='barcode' label='Mã vạch' placeholder='Nhập mã vạch' />
        <div className='sm:col-span-2'>
          <TextField
            form={form}
            name='name'
            label={isDrug ? 'Tên thuốc' : 'Tên hàng'}
            required
            placeholder={isDrug ? 'Nhập tên thuốc' : 'Nhập tên hàng'}
          />
        </div>
        <TextField form={form} name='shortName' label='Tên viết tắt' placeholder='Nhập tên viết tắt' />
        <RequiredSelectField
          form={form}
          name='categoryId'
          label='Nhóm hàng'
          emptyMessage='Chưa chọn nhóm hàng'
          placeholder='Chọn nhóm hàng (Bắt buộc)'
          items={options}
        />
      </div>
      <DrugFormImageField form={form} />
    </div>
  )
}
