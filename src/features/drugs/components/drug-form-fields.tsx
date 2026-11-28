import type { DrugCategory } from '@/api/contract'
import { buildCategoryTree, flattenTree } from '@/lib/category-tree'
import { DrugFormCodeField } from './drug-form-code-field'
import { DrugFormImageField } from './drug-form-image-field'
import { RequiredSelectField, TextField, type DrugForm } from './drug-form-inputs'

/**
 * Khối đầu form như KiotViet: trái là Mã hàng | Mã vạch, Tên (cả hàng), Tên viết tắt | Nhóm hàng;
 * phải là khung ảnh.
 */
export function DrugFormFields({ form, categories }: { form: DrugForm; categories: DrugCategory[] }) {
  // Thụt lề bằng depth (padding trong danh sách) để ô đã chọn hiện tên sạch.
  // Chỉ nhóm đang hoạt động (BE từ chối nhóm ngừng); nhóm đang gán vẫn giữ để ô không trống.
  const currentId = form.getValues('categoryId')
  const usable = categories.filter((c) => c.status === 'ACTIVE' || c.id === currentId)
  const options = flattenTree(buildCategoryTree(usable)).map((c) => ({
    value: c.id,
    label: c.name,
    depth: c.depth,
  }))
  const isDrug = form.watch('type') === 'drug'
  return (
    <div className='flex flex-col-reverse gap-5 md:flex-row'>
      <div className='grid min-w-0 flex-1 items-start gap-x-6 gap-y-3 sm:grid-cols-2'>
        <DrugFormCodeField form={form} />
        <TextField form={form} name='barcode' label='Mã vạch hàng hoá' placeholder='Nhập mã vạch' />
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
