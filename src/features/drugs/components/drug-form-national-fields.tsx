import { AlertTriangle } from 'lucide-react'
import {
  DOSAGE_FORM_LABELS,
  type DqgNationalDrug,
  type Unit,
} from '@/api/contract'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DqgNationalDrugPicker } from '@/features/dqg-mapping/components/dqg-national-drug-picker'
import {
  RequiredSelectField,
  SwitchField,
  TextField,
  grid,
  sectionTitle,
  type DrugForm,
} from './drug-form-inputs'
import { DrugFormRouteField } from './drug-form-route-field'

const dosageFormItems = Object.entries(DOSAGE_FORM_LABELS).map(([value, label]) => ({ value, label }))

/** Ghép đơn vị gốc theo TÊN (DQG chỉ có tên đơn vị). Không khớp → để trống. */
// eslint-disable-next-line react-refresh/only-export-components
export function applyNationalDrug(form: DrugForm, n: DqgNationalDrug, units: Unit[]) {
  const opts = { shouldValidate: form.formState.isSubmitted, shouldDirty: true }
  form.setValue('nationalDrugId', n.nationalDrugId, opts)
  form.setValue('name', n.name, opts)
  form.setValue('registrationNumber', n.registrationNumber, opts)
  form.setValue('genericName', n.activeIngredient, opts)
  form.setValue('strength', n.strength, opts)
  form.setValue('manufacturer', n.manufacturerName ?? '', opts)
  if (n.countryOfOrigin) form.setValue('countryOfOrigin', n.countryOfOrigin, opts)
  if (n.packaging) form.setValue('packaging', n.packaging, opts)
  const unitName = n.unitName?.toLowerCase()
  const unit = unitName ? units.find((u) => u.name.toLowerCase() === unitName) : undefined
  if (unit && !form.getValues('baseUnitId')) form.setValue('baseUnitId', unit.id, opts)
}

/** Field dược + ô tra DQG. Chọn từ DQG thì khoá mã DQG/SĐK/hoạt chất/hàm lượng/hãng. */
export function DrugFormNationalFields({ form, units, isUpdate, onBaseUnitChange }: {
  form: DrugForm
  units: Unit[]
  isUpdate: boolean
  onBaseUnitChange: (unitId: string) => void
}) {
  const nationalId = form.watch('nationalDrugId')
  const locked = Boolean(nationalId)
  const pickedName = locked ? form.watch('name') : undefined
  const pickerError = form.formState.errors.nationalDrugId?.message
  return (
    <section className='space-y-3'>
      <h3 className={sectionTitle}>Thông tin thuốc</h3>
      {!isUpdate && (
        <div className='space-y-1'>
          <DqgNationalDrugPicker
            label='Tìm thuốc trong danh mục Dược quốc gia...'
            selectedLabel={pickedName || undefined}
            onPick={(n) => {
              applyNationalDrug(form, n, units)
              const unitId = form.getValues('baseUnitId')
              if (unitId) onBaseUnitChange(unitId)
            }}
          />
          {pickerError && <p className='text-destructive text-sm'>{pickerError}</p>}
        </div>
      )}
      {locked ? (
        <div className='flex items-center gap-2 text-sm'>
          <Badge className='bg-emerald-600'>Đã liên thông</Badge>
          <span className='font-mono'>{nationalId}</span>
          {!isUpdate && (
            <Button
              type='button'
              variant='link'
              size='sm'
              className='h-auto p-0'
              onClick={() =>
                form.setValue('nationalDrugId', undefined, {
                  shouldDirty: true,
                  shouldValidate: form.formState.isSubmitted,
                })
              }
            >
              Bỏ liên kết
            </Button>
          )}
        </div>
      ) : (
        <Alert>
          <AlertTriangle className='size-4' />
          <AlertDescription>
            Thuốc chưa liên thông. Cần ghép mã ở màn "Ghép mã thuốc" trước khi gửi dữ liệu lên CSDL Dược.
          </AlertDescription>
        </Alert>
      )}
      <div className={grid}>
        <TextField form={form} name='registrationNumber' label='Số đăng ký' required locked={locked} />
        <TextField form={form} name='genericName' label='Hoạt chất' required locked={locked} />
        <TextField form={form} name='strength' label='Hàm lượng' required locked={locked} />
        <TextField form={form} name='packaging' label='Quy cách đóng gói' required />
        <RequiredSelectField
          form={form}
          name='dosageForm'
          label='Dạng bào chế'
          emptyMessage='Chưa chọn dạng bào chế'
          items={dosageFormItems}
        />
        <DrugFormRouteField form={form} />
      </div>
      <SwitchField form={form} name='isPrescriptionOnly' label='Thuốc kê đơn' />
      <SwitchField form={form} name='isControlled' label='Thuốc kiểm soát đặc biệt' />
    </section>
  )
}
