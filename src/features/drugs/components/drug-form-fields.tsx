import type { UseFormReturn } from 'react-hook-form'
import {
  DOSAGE_FORM_LABELS,
  type DrugCategory,
  type UpdateDrugInput,
} from '@/api/contract'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { SelectDropdown } from '@/components/select-dropdown'

type DrugForm = UseFormReturn<UpdateDrugInput>

type TextFieldName =
  | 'code'
  | 'name'
  | 'genericName'
  | 'strength'
  | 'manufacturer'
  | 'countryOfOrigin'
  | 'registrationNumber'

function TextField({
  form,
  name,
  label,
}: {
  form: DrugForm
  name: TextFieldName
  label: string
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label} *</FormLabel>
          <FormControl>
            <Input {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

/**
 * Select bắt buộc chọn. Không dùng FormMessage vì message mặc định của zod
 * cho enum/id rỗng không phải tiếng Việt dễ hiểu — dùng emptyMessage riêng.
 */
export function RequiredSelectField({
  form,
  name,
  label,
  items,
  emptyMessage,
  onChange,
}: {
  form: DrugForm
  name: 'dosageForm' | 'categoryId' | 'baseUnitId'
  label: string
  items: { label: string; value: string }[]
  emptyMessage: string
  onChange?: (value: string) => void
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field, fieldState }) => (
        <FormItem>
          <FormLabel>{label} *</FormLabel>
          <SelectDropdown
            isControlled
            defaultValue={field.value}
            onValueChange={(v) => {
              field.onChange(v)
              onChange?.(v)
            }}
            placeholder='Chọn'
            items={items}
          />
          {fieldState.error && (
            <p className='text-destructive text-sm'>{emptyMessage}</p>
          )}
        </FormItem>
      )}
    />
  )
}

function SwitchField({
  form,
  name,
  label,
}: {
  form: DrugForm
  name: 'isPrescriptionOnly' | 'isControlled'
  label: string
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className='flex items-center gap-2'>
          <FormControl>
            <Switch checked={field.value} onCheckedChange={field.onChange} />
          </FormControl>
          <FormLabel className='font-normal'>{label}</FormLabel>
        </FormItem>
      )}
    />
  )
}

const sectionTitle = 'text-sm font-semibold'
const grid = 'grid gap-4 sm:grid-cols-2'

/** Ba nhóm trường đầu của form: thông tin, đăng ký/nguồn gốc, phân loại. */
export function DrugFormFields({
  form,
  categories,
}: {
  form: DrugForm
  categories: DrugCategory[]
}) {
  return (
    <>
      <section className='space-y-3'>
        <h3 className={sectionTitle}>Thông tin thuốc</h3>
        <div className={grid}>
          <TextField form={form} name='code' label='Mã thuốc' />
          <TextField form={form} name='name' label='Tên thương mại' />
          <TextField form={form} name='genericName' label='Hoạt chất' />
          <TextField form={form} name='strength' label='Hàm lượng' />
          <RequiredSelectField
            form={form}
            name='dosageForm'
            label='Dạng bào chế'
            emptyMessage='Chưa chọn dạng bào chế'
            items={Object.entries(DOSAGE_FORM_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
          />
          <RequiredSelectField
            form={form}
            name='categoryId'
            label='Nhóm thuốc'
            emptyMessage='Chưa chọn nhóm thuốc'
            items={categories.map((c) => ({ value: c.id, label: c.name }))}
          />
        </div>
      </section>

      <section className='space-y-3'>
        <h3 className={sectionTitle}>Đăng ký và nguồn gốc</h3>
        <div className={grid}>
          <TextField form={form} name='registrationNumber' label='Số đăng ký' />
          <TextField form={form} name='manufacturer' label='Nhà sản xuất' />
          <TextField form={form} name='countryOfOrigin' label='Nước sản xuất' />
        </div>
      </section>

      <section className='space-y-3'>
        <h3 className={sectionTitle}>Phân loại</h3>
        <SwitchField form={form} name='isPrescriptionOnly' label='Thuốc kê đơn' />
        <SwitchField
          form={form}
          name='isControlled'
          label='Thuốc kiểm soát đặc biệt'
        />
      </section>
    </>
  )
}
