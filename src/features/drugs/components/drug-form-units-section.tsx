import { useState } from 'react'
import type { DrugConversionInput, Unit } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { UnitMutateDialog } from '@/features/units/components/unit-mutate-dialog'
import { FormField, FormItem } from '@/components/ui/form'
import { SelectDropdown } from '@/components/select-dropdown'
import type { DrugForm } from './drug-form-inputs'
import { DrugFormSectionCard } from './drug-form-section-card'
import { DrugUnitConversionEditor } from './drug-unit-conversion-editor'
import {
  BASE_UNIT_FIELD_ID, CREATE_UNIT_LABEL, CREATE_UNIT_VALUE, BASE_UNIT_LABEL_ID, rowsAfterBaseUnitChange,
}  from './drug-unit-conversion-utils'

type Props = {
  form: DrugForm
  units: Unit[]
  baseUnitId: string
  conversions: DrugConversionInput[]
  onConversionsChange: (rows: DrugConversionInput[]) => void
  errors: string[]
  disabled: boolean
  /** Hệ số đã lưu theo đơn vị (đang sửa hàng) — để gợi ý khi đổi quy cách đơn vị đã dùng (BE D4). */
  savedFactors?: Record<string, number>
}

/** Thẻ "Thiết lập đơn vị tính" như KiotViet: đơn vị nhỏ nhất + các đơn vị lớn hơn + lỗi gom. */
export function DrugFormUnitsSection({
  form, units, baseUnitId, conversions, onConversionsChange, errors, disabled, savedFactors,
}: Props) {
  // Đổi đơn vị nhỏ nhất: đổi luôn đơn vị của dòng gốc cũ (giữ giá, mã vạch) thay vì để lại 2 dòng hệ số 1.
  const changeBaseUnit = (unitId: string) => {
    const old = form.getValues('baseUnitId')
    form.setValue('baseUnitId', unitId, { shouldDirty: true, shouldValidate: form.formState.isSubmitted })
    onConversionsChange(rowsAfterBaseUnitChange(form.getValues('conversions'), old, unitId))
  }
  const canCreateUnit = useCan('unit:create')
  const [creating, setCreating] = useState(false)
  // Đơn vị đã dùng ở dòng quy đổi khác không được chọn làm đơn vị nhỏ nhất.
  const taken = new Set(conversions.filter((c) => c.unitId && c.unitId !== baseUnitId).map((c) => c.unitId))

  return (
    <DrugFormSectionCard
      title='Thiết lập đơn vị tính'
      description='Chọn đơn vị nhỏ nhất (vd. viên) để tính tồn kho và nhập giá bán lẻ, rồi thêm đơn vị lớn hơn nếu bán hoặc nhập theo vỉ, hộp. Ví dụ: 1 vỉ gồm 10 viên, 1 hộp gồm 100 viên.'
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
              <FormItem id={BASE_UNIT_FIELD_ID} className='gap-1'>
                <SelectDropdown
                  isControlled
                  defaultValue={field.value ?? ''}
                  onValueChange={(v) => (v === CREATE_UNIT_VALUE ? setCreating(true) : changeBaseUnit(v))}
                  placeholder='Chọn đơn vị nhỏ nhất'
                  aria-labelledby={BASE_UNIT_LABEL_ID}
                  items={[
                    ...units.filter((u) => !taken.has(u.id)).map((u) => ({ value: u.id, label: u.name })),
                    ...(canCreateUnit ? [{ value: CREATE_UNIT_VALUE, label: CREATE_UNIT_LABEL }] : []),
                  ]}
                  className='w-full'
                />
                {fieldState.error && (
                  <p className='text-destructive text-xs'>
                    {field.value ? fieldState.error.message : 'Chưa chọn đơn vị nhỏ nhất'}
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
      {creating && (
        <UnitMutateDialog
          open
          onOpenChange={(o) => !o && setCreating(false)}
          onCreated={(u) => changeBaseUnit(u.id)}
        />
      )}
    </DrugFormSectionCard>
  )
}
