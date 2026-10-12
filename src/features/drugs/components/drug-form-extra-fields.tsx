import { toast } from 'sonner'
import { useCreateLocation, useLocations } from '@/api/hooks/use-locations'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { SelectDropdown } from '@/components/select-dropdown'
import { CatalogPickerWithCreate } from './catalog-picker-with-create'
import { reportCatalogCreateError } from './drug-form-errors'
import { DrugFormImageField } from './drug-form-image-field'
import { TextField, grid, sectionTitle, type DrugForm } from './drug-form-inputs'

const weightUnitItems = [
  { value: 'g', label: 'g' },
  { value: 'kg', label: 'kg' },
]

function WeightField({ form }: { form: DrugForm }) {
  return (
    <div className='flex items-start gap-2'>
      <FormField
        control={form.control}
        name='weight'
        render={({ field }) => (
          <FormItem className='flex-1'>
            <FormLabel>Trọng lượng</FormLabel>
            <FormControl>
              <Input
                type='number'
                min={0}
                step='any'
                value={field.value ?? ''}
                onChange={(e) => field.onChange(e.target.value === '' ? undefined : Number(e.target.value))}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name='weightUnit'
        render={({ field }) => (
          <FormItem className='w-24'>
            <FormLabel>Đơn vị</FormLabel>
            <SelectDropdown isControlled defaultValue={field.value} onValueChange={field.onChange} items={weightUnitItems} />
          </FormItem>
        )}
      />
    </div>
  )
}

/** Trường Spec A2 dùng chung thuốc + hàng thường: mã vạch, tên viết tắt, vị trí, trọng lượng, ảnh. */
export function DrugFormExtraFields({ form }: { form: DrugForm }) {
  const { data: locations = [] } = useLocations()
  const createLocation = useCreateLocation()

  const onCreateLocation = async (name: string) => {
    try {
      const loc = await createLocation.mutateAsync({ name })
      toast.success(`Đã thêm vị trí "${loc.name}"`)
      return loc
    } catch (error) {
      // Trùng tên → hiện dưới ô Vị trí; lỗi khác → toast.
      reportCatalogCreateError(form, 'locationIds', error, 'Không tạo được vị trí')
      return null
    }
  }

  return (
    <section className='space-y-3'>
      <h3 className={sectionTitle}>Mã vạch, vị trí, trọng lượng</h3>
      <div className={grid}>
        <TextField form={form} name='barcode' label='Mã vạch' />
        <TextField form={form} name='shortName' label='Tên viết tắt' />
        <FormField
          control={form.control}
          name='locationIds'
          render={({ field, fieldState }) => (
            <FormItem>
              <FormLabel>Vị trí</FormLabel>
              <CatalogPickerWithCreate
                multiple
                items={locations}
                value={field.value}
                onChange={(ids) => {
                  // Xoá lỗi server cũ (DUPLICATE_NAME) khi đã chọn/bỏ mục.
                  form.clearErrors('locationIds')
                  field.onChange(ids)
                }}
                placeholder='Chọn vị trí'
                onCreate={onCreateLocation}
                invalid={!!fieldState.error}
              />
              <FormMessage />
            </FormItem>
          )}
        />
        <WeightField form={form} />
      </div>
      <DrugFormImageField form={form} />
    </section>
  )
}
