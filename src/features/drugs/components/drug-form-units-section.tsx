import type { DrugConversionInput, Unit } from '@/api/contract'
import { FormField, FormItem } from '@/components/ui/form'
import { SelectDropdown } from '@/components/select-dropdown'
import type { DrugForm } from './drug-form-inputs'
import { DrugFormSectionCard } from './drug-form-section-card'
import { DrugUnitConversionEditor } from './drug-unit-conversion-editor'

type Props = {
  form: DrugForm
  units: Unit[]
  baseUnitId: string
  conversions: DrugConversionInput[]
  onConversionsChange: (rows: DrugConversionInput[]) => void
  onBaseUnitChange: (unitId: string) => void
  errors: string[]
  disabled: boolean
  /** Hệ số đã lưu theo đơn vị (đang sửa hàng) — để gợi ý khi đổi quy cách đơn vị đã dùng (BE D4). */
  savedFactors?: Record<string, number>
}

/** Thẻ "Thiết lập đơn vị tính" như KiotViet: đơn vị cơ bản + các đơn vị quy đổi + lỗi gom. */
export function DrugFormUnitsSection({
  form, units, baseUnitId, conversions, onConversionsChange, onBaseUnitChange, errors, disabled, savedFactors,
}: Props) {
  // Đổi đơn vị cơ bản: đổi luôn đơn vị của dòng gốc cũ (giữ giá, mã vạch) thay vì để lại 2 dòng hệ số 1.
  const changeBaseUnit = (unitId: string) => {
    const old = form.getValues('baseUnitId')
    form.setValue('baseUnitId', unitId, { shouldDirty: true, shouldValidate: form.formState.isSubmitted })
    const rows = form.getValues('conversions')
    if (old && rows.some((r) => r.unitId === old) && !rows.some((r) => r.unitId === unitId)) {
      onConversionsChange(rows.map((r) => (r.unitId === old ? { ...r, unitId, factor: 1 } : r)))
    } else {
      onBaseUnitChange(unitId)
    }
  }
  // Đơn vị đã dùng ở dòng quy đổi khác không được chọn làm đơn vị cơ bản.
  const taken = new Set(conversions.filter((c) => c.unitId && c.unitId !== baseUnitId).map((c) => c.unitId))

  return (
    <DrugFormSectionCard
      title='Thiết lập đơn vị tính'
      description='Thêm đơn vị bán hoặc nhập như vỉ, hộp. Đặt công thức quy đổi để tính nhanh giá và tồn kho. Ví dụ: 1 vỉ = 10 viên, 1 hộp = 10 vỉ.'
    >
      <DrugUnitConversionEditor
        value={conversions}
        onChange={onConversionsChange}
        baseUnitId={baseUnitId}
        units={units}
        disabled={disabled}
        savedFactors={savedFactors}
        baseUnitSelect={
          <FormField
            control={form.control}
            name='baseUnitId'
            render={({ field, fieldState }) => (
              <FormItem className='gap-1'>
                <SelectDropdown
                  isControlled
                  defaultValue={field.value ?? ''}
                  onValueChange={changeBaseUnit}
                  placeholder='Chọn đơn vị cơ bản'
                  items={units.filter((u) => !taken.has(u.id)).map((u) => ({ value: u.id, label: u.name }))}
                  className='w-full'
                />
                {fieldState.error && (
                  <p className='text-destructive text-xs'>
                    {field.value ? fieldState.error.message : 'Chưa chọn đơn vị cơ bản'}
                  </p>
                )}
              </FormItem>
            )}
          />
        }
      />
      {errors.length > 0 && (
        <ul className='text-destructive mt-2 space-y-1 text-sm'>
          {errors.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
    </DrugFormSectionCard>
  )
}
