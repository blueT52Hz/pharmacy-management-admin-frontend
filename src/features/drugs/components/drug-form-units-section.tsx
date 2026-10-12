import type { DrugConversionInput, Unit } from '@/api/contract'
import { RequiredSelectField, type DrugForm } from './drug-form-inputs'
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
}

/** Khối "Đơn vị và giá bán": đơn vị gốc + bộ quy đổi + lỗi gom. */
export function DrugFormUnitsSection({
  form, units, baseUnitId, conversions, onConversionsChange, onBaseUnitChange, errors, disabled,
}: Props) {
  return (
    <section className='space-y-3'>
      <h3 className='text-sm font-semibold'>Đơn vị và giá bán</h3>
      <div className='sm:w-1/2'>
        <RequiredSelectField
          form={form}
          name='baseUnitId'
          label='Đơn vị gốc'
          emptyMessage='Chưa chọn đơn vị gốc'
          items={units.map((u) => ({ value: u.id, label: u.name }))}
          onChange={onBaseUnitChange}
        />
      </div>
      <DrugUnitConversionEditor
        value={conversions}
        onChange={onConversionsChange}
        baseUnitId={baseUnitId}
        units={units}
        disabled={disabled}
      />
      {errors.length > 0 && (
        <ul className='text-destructive space-y-1 text-sm'>
          {errors.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
    </section>
  )
}
