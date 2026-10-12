import type { DrugCategory } from '@/api/contract'
import { buildCategoryTree, flattenTree } from '@/lib/category-tree'
import {
  NumberField,
  RequiredSelectField,
  TextField,
  grid,
  sectionTitle,
  type DrugForm,
} from './drug-form-inputs'

/** Phần chung cho thuốc và hàng thường: mã, tên, nhóm, nguồn gốc, định mức tồn. */
export function DrugFormFields({ form, categories }: { form: DrugForm; categories: DrugCategory[] }) {
  // Thụt lề bằng depth (padding trong danh sách) để ô đã chọn hiện tên sạch.
  const options = flattenTree(buildCategoryTree(categories)).map((c) => ({
    value: c.id,
    label: c.name,
    depth: c.depth,
  }))
  const isDrug = form.watch('type') === 'drug'
  const locked = Boolean(form.watch('nationalDrugId'))
  return (
    <section className='space-y-3'>
      <h3 className={sectionTitle}>Thông tin chung</h3>
      <div className={grid}>
        <TextField form={form} name='code' label='Mã hàng' placeholder='Để trống để tự sinh' />
        <TextField form={form} name='name' label={isDrug ? 'Tên thuốc' : 'Tên hàng'} required />
        <RequiredSelectField
          form={form}
          name='categoryId'
          label='Nhóm hàng'
          emptyMessage='Chưa chọn nhóm hàng'
          items={options}
        />
        <TextField form={form} name='manufacturer' label='Hãng sản xuất' locked={isDrug && locked} />
        <TextField form={form} name='countryOfOrigin' label='Nước sản xuất' />
        {/* Hàng thường: Quy cách tuỳ chọn; thuốc đã có ô bắt buộc ở DrugFormNationalFields. */}
        {!isDrug && (
          <TextField form={form} name='packaging' label='Quy cách' placeholder='VD: Hộp 50 cái' />
        )}
        <NumberField form={form} name='minStock' label='Tồn tối thiểu' />
        <NumberField form={form} name='maxStock' label='Tồn tối đa' />
      </div>
    </section>
  )
}
