import { AlertTriangle } from 'lucide-react'
import {
  DOSAGE_FORM_LABELS,
  type DqgNationalDrug,
  type Unit,
} from '@/api/contract'
import { Badge } from '@/components/ui/badge'
import { isProductFromBe } from '@/api/contract/be-missing-fields'
import { BeMissingNote } from '@/components/be-missing'
import { Button } from '@/components/ui/button'
import { DqgNationalDrugPicker } from '@/features/dqg-mapping/components/dqg-national-drug-picker'
import {
  RequiredSelectField,
  SwitchField,
  TextField,
  cardGrid,
  type DrugForm,
} from './drug-form-inputs'
import { DrugFormManufacturerField } from './drug-form-manufacturer-field'
import { DrugFormRouteField } from './drug-form-route-field'
import { DrugFormSectionCard } from './drug-form-section-card'

// Chế độ BE: bỏ viên sủi/thuốc xịt — BE không có dạng tương ứng nên lưu xong sẽ đọc lại thành dạng khác
// (vi phạm "gõ vào rồi mất"). Mock toàn phần giữ đủ.
const BE_UNMAPPED_FORMS = new Set(['vien-sui', 'xit'])
const dosageFormItems = Object.entries(DOSAGE_FORM_LABELS)
  .filter(([value]) => !isProductFromBe() || !BE_UNMAPPED_FORMS.has(value))
  .map(([value, label]) => ({ value, label }))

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

/** Dòng trạng thái liên thông DQG ở đầu thẻ Thông tin thuốc. */
function NationalLinkStatus({ form, isUpdate }: { form: DrugForm; isUpdate: boolean }) {
  const nationalId = form.watch('nationalDrugId')
  // BE chưa có mã DQG: không tra/ghép trên form thuốc.
  if (isProductFromBe()) {
    return (
      <div className='text-muted-foreground flex items-center gap-2 text-xs'>
        Liên thông CSDL Dược quốc gia <BeMissingNote />
      </div>
    )
  }
  if (!nationalId) {
    return (
      <p className='flex items-center gap-1.5 text-xs text-amber-600'>
        <AlertTriangle className='size-3.5' />
        Chưa liên thông CSDL Dược quốc gia — cần ghép mã trước khi gửi chứng từ.
      </p>
    )
  }
  return (
    <div className='flex items-center gap-2 text-xs'>
      <Badge className='bg-emerald-600'>Đã liên thông</Badge>
      <span className='font-mono'>{nationalId}</span>
      {!isUpdate && (
        <Button
          type='button'
          variant='link'
          size='sm'
          className='h-auto p-0 text-xs'
          onClick={() =>
            form.setValue('nationalDrugId', undefined, { shouldDirty: true, shouldValidate: form.formState.isSubmitted })
          }
        >
          Bỏ liên kết
        </Button>
      )}
    </div>
  )
}

/**
 * Thẻ "Thông tin thuốc" (lưới 4 cột như KiotViet) + ô tra DQG khi tạo.
 * Chọn từ DQG thì khoá SĐK/hoạt chất/hàm lượng/hãng.
 */
export function DrugFormNationalFields({ form, units, isUpdate, onBaseUnitChange }: {
  form: DrugForm
  units: Unit[]
  isUpdate: boolean
  onBaseUnitChange: (unitId: string) => void
}) {
  const beMode = isProductFromBe()
  const locked = Boolean(form.watch('nationalDrugId'))
  const pickedName = locked ? form.watch('name') : undefined
  const pickerError = form.formState.errors.nationalDrugId?.message
  return (
    <DrugFormSectionCard title='Thông tin thuốc'>
      <div className='space-y-3'>
        {!isUpdate && !beMode && (
          <div className='space-y-1'>
            <DqgNationalDrugPicker
              label='Tìm thuốc trong danh mục Dược quốc gia để điền sẵn...'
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
        <NationalLinkStatus form={form} isUpdate={isUpdate} />
        <div className={cardGrid}>
          <TextField form={form} name='registrationNumber' label='Số đăng ký' required locked={locked} placeholder='Bắt buộc' />
          <TextField form={form} name='genericName' label='Hoạt chất' required={!beMode} locked={locked} placeholder='Bắt buộc' />
          <TextField form={form} name='strength' label='Hàm lượng' required={!beMode} locked={locked} placeholder='Bắt buộc' />
          <TextField form={form} name='packaging' label='Quy cách đóng gói' required={!beMode} placeholder='Bắt buộc' />
          <RequiredSelectField
            form={form}
            name='dosageForm'
            label='Dạng bào chế'
            emptyMessage='Chưa chọn dạng bào chế'
            placeholder={beMode ? 'Chọn' : 'Bắt buộc'}
            required={!beMode}
            items={dosageFormItems}
          />
          <DrugFormRouteField form={form} />
          <DrugFormManufacturerField form={form} locked={locked} />
          <TextField form={form} name='countryOfOrigin' label='Nước sản xuất' placeholder='Nhập nước sản xuất' />
        </div>
        <div className='flex flex-wrap gap-x-8 gap-y-2'>
          <SwitchField form={form} name='isPrescriptionOnly' label='Thuốc kê đơn' />
          <SwitchField form={form} name='isControlled' label='Thuốc kiểm soát đặc biệt' />
        </div>
      </div>
    </DrugFormSectionCard>
  )
}

/** Hàng thường: thẻ "Thông tin khác" (hãng, nước SX, quy cách — đều tuỳ chọn). */
export function GoodsFormOriginFields({ form }: { form: DrugForm }) {
  return (
    <DrugFormSectionCard title='Thông tin khác'>
      <div className={cardGrid}>
        <DrugFormManufacturerField form={form} />
        <TextField form={form} name='countryOfOrigin' label='Nước sản xuất' placeholder='Nhập nước sản xuất' />
        <TextField form={form} name='packaging' label='Quy cách' placeholder='VD: Hộp 50 cái' />
      </div>
    </DrugFormSectionCard>
  )
}
