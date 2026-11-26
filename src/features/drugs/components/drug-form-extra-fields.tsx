import { toast } from 'sonner'
import { useCreateLocation, useLocations } from '@/api/hooks/use-locations'
import { BeMissingNote } from '@/components/be-missing'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { isBeMissingName } from './be-missing-field'
import { CatalogPickerWithCreate } from './catalog-picker-with-create'
import { reportCatalogCreateError } from './drug-form-errors'
import type { DrugForm } from './drug-form-inputs'
import { DrugFormSectionCard } from './drug-form-section-card'

const weightUnitItems = [
  { value: 'g', label: 'g' },
  { value: 'kg', label: 'kg' },
]

/** Ô số + chọn đơn vị dính liền nhau như KiotViet ("0 | g ▾"). */
function WeightField({ form }: { form: DrugForm }) {
  // Chế độ BE: BE chưa có trọng lượng → khoá cả ô số lẫn đơn vị.
  const beMissing = isBeMissingName('weight')
  return (
    <FormField
      control={form.control}
      name='weight'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Trọng lượng</FormLabel>
          <div className='flex'>
            <FormControl>
              <Input
                type='number'
                min={0}
                step='any'
                disabled={beMissing}
                className='relative rounded-e-none! text-end focus-visible:z-10'
                value={field.value ?? ''}
                onChange={(e) => field.onChange(e.target.value === '' ? undefined : Number(e.target.value))}
              />
            </FormControl>
            <FormField
              control={form.control}
              name='weightUnit'
              render={({ field: unit }) => (
                // Select thô có aria-label, không bọc FormControl: nằm trong FormItem của ô `weight` → tránh trùng id.
                <Select value={unit.value} onValueChange={unit.onChange} disabled={beMissing}>
                  <SelectTrigger aria-label='Đơn vị trọng lượng' className='w-24 rounded-s-none! border-s-0'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {weightUnitItems.map((u) => (
                      <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
          <FormMessage />
          {beMissing && <BeMissingNote />}
        </FormItem>
      )}
    />
  )
}

/** Thẻ "Vị trí, trọng lượng" (dùng chung thuốc + hàng thường). */
export function DrugFormExtraFields({ form }: { form: DrugForm }) {
  const { data: locations = [] } = useLocations()
  const createLocation = useCreateLocation()
  const locationsMissing = isBeMissingName('locationIds')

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
    <DrugFormSectionCard
      title='Vị trí, trọng lượng'
      description='Quản lý việc sắp xếp kho, vị trí bán hàng hoặc trọng lượng hàng hóa'
    >
      <div className='grid items-start gap-x-6 gap-y-3 sm:grid-cols-2'>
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
                onCreate={locationsMissing ? undefined : onCreateLocation}
                disabled={locationsMissing}
                invalid={!!fieldState.error}
              />
              <FormMessage />
              {locationsMissing && <BeMissingNote />}
            </FormItem>
          )}
        />
        <WeightField form={form} />
      </div>
    </DrugFormSectionCard>
  )
}
