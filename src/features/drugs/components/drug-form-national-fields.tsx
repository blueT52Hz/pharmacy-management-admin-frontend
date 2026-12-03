import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import {
  DOSAGE_FORM_LABELS,
  type DqgNationalDrug,
  type Unit,
} from '@/api/contract'
import { Badge } from '@/components/ui/badge'
import { isProductFromBe } from '@/api/contract/be-missing-fields'
import { specialControlTypeName } from '@/api/contract/special-control-type'
import { Button } from '@/components/ui/button'
import { DqgNationalDrugPicker } from '@/features/dqg-mapping/components/dqg-national-drug-picker'
import {
  RequiredSelectField,
  SwitchField,
  TextField,
  cardGrid,
  type DrugForm,
} from './drug-form-inputs'
import { DrugFormCatalogDrugPicker } from './drug-form-catalog-drug-picker'
import { DrugFormNoPackagingWarning } from './drug-form-no-packaging-warning'
import { DrugFormManufacturerField } from './drug-form-manufacturer-field'
import { DrugFormRouteField } from './drug-form-route-field'
import { DrugFormSectionCard } from './drug-form-section-card'
import { useApplyCatalogDrug } from './use-apply-catalog-drug'

// Mọi dạng bào chế FE đều có ở BE (viên sủi, thuốc xịt thêm ở migration 20261024020000).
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

/** Chế độ BE: trạng thái liên kết danh mục CSDL Dược (bắt buộc với hàng thuốc). */
function CatalogLinkStatus({ form }: { form: DrugForm }) {
  const code = form.watch('nationalDrugId')
  if (!form.watch('catalogDrugId')) {
    return (
      <p className='flex items-center gap-1.5 text-xs text-amber-600'>
        <AlertTriangle className='size-3.5' />
        Chưa chọn thuốc trong danh mục CSDL Dược — hoạt chất, hàm lượng, số đăng ký, kê đơn lấy theo thuốc đã chọn.
      </p>
    )
  }
  return (
    <div className='space-y-1'>
      <div className='flex items-center gap-2 text-xs'>
        <Badge className='bg-emerald-600'>Đã liên kết danh mục</Badge>
        <span className='font-mono'>{code}</span>
      </div>
      <DrugFormNoPackagingWarning drugId={form.watch('catalogDrugId')} />
    </div>
  )
}

/** Dòng trạng thái liên thông DQG ở đầu thẻ Thông tin thuốc. */
function NationalLinkStatus({ form, isUpdate }: { form: DrugForm; isUpdate: boolean }) {
  const nationalId = form.watch('nationalDrugId')
  if (isProductFromBe()) return <CatalogLinkStatus form={form} />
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
 * Chọn từ DQG thì khoá SĐK/hoạt chất/hàm lượng/hãng. Chế độ BE: thông tin dược luôn theo thuốc trong danh mục (kể cả
 * thuốc tự thêm - sửa ở Danh sách thuốc).
 */
export function DrugFormNationalFields({ form, units, isUpdate, onBaseUnitChange }: {
  form: DrugForm
  units: Unit[]
  isUpdate: boolean
  /** Đơn vị nhỏ nhất vừa đổi (`oldId` = đơn vị trước đó) → cập nhật bộ quy đổi giữ giá dòng gốc cũ. */
  onBaseUnitChange: (unitId: string, oldId?: string) => void
}) {
  const beMode = isProductFromBe()
  const applyCatalogDrug = useApplyCatalogDrug(form)
  // Chế độ BE: thông tin dược luôn là của thuốc trong danh mục - không gõ tay.
  const locked = beMode || Boolean(form.watch('nationalDrugId'))
  const pickedName = locked ? form.watch('name') : undefined
  const pickerError = form.formState.errors.nationalDrugId?.message
  const catalogError = form.formState.errors.catalogDrugId?.message
  // Tên thuốc vừa chọn (tên sản phẩm có thể khác tên thuốc); sửa hàng đã liên kết thì hiện mã.
  const [catalogPick, setCatalogPick] = useState<string>()
  const linkedCode = form.watch('catalogDrugId') ? form.watch('nationalDrugId') : undefined
  const lockedPlaceholder = locked && beMode ? 'Theo thuốc trong danh mục' : 'Bắt buộc'
  const required = !beMode
  return (
    <DrugFormSectionCard title='Thông tin thuốc'>
      <div className='space-y-3'>
        {beMode && (!isUpdate || !linkedCode) && (
          <div className='space-y-1'>
            <DrugFormCatalogDrugPicker
              selectedLabel={catalogPick ?? linkedCode}
              onPick={(drug) => {
                void applyCatalogDrug(drug)
                setCatalogPick(`${drug.name} · ${drug.code}`)
              }}
            />
            {catalogError && <p className='text-destructive text-sm'>{catalogError}</p>}
          </div>
        )}
        {!isUpdate && !beMode && (
          <div className='space-y-1'>
            <DqgNationalDrugPicker
              label='Tìm thuốc trong danh mục Dược quốc gia để điền sẵn...'
              selectedLabel={pickedName || undefined}
              onPick={(n) => {
                const oldId = form.getValues('baseUnitId')
                applyNationalDrug(form, n, units)
                const unitId = form.getValues('baseUnitId')
                // Đi cùng đường với ô chọn đơn vị: dòng gốc cũ đổi đơn vị (giữ giá, mã vạch), không bị đẩy xuống.
                if (unitId) onBaseUnitChange(unitId, oldId)
              }}
            />
            {pickerError && <p className='text-destructive text-sm'>{pickerError}</p>}
          </div>
        )}
        <NationalLinkStatus form={form} isUpdate={isUpdate} />
        <div className={cardGrid}>
          <TextField hint form={form} name='registrationNumber' label='Số đăng ký' required={required} locked={locked} placeholder={lockedPlaceholder} />
          <TextField hint form={form} name='genericName' label='Hoạt chất' required={required} locked={locked} placeholder={lockedPlaceholder} />
          <TextField
            hint
            form={form}
            name='strength'
            label='Hàm lượng'
            required={!beMode}
            locked={locked}
            placeholder={lockedPlaceholder}
          />
          <TextField hint form={form} name='packaging' label='Quy cách đóng gói' required={!beMode} placeholder='Bắt buộc' />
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
          <TextField
            hint
            form={form}
            name='countryOfOrigin'
            label='Nước sản xuất'
            locked={locked && beMode}
            placeholder={locked && beMode ? lockedPlaceholder : 'Nhập nước sản xuất'}
          />
        </div>
        <div className='flex flex-wrap gap-x-8 gap-y-2'>
          {/* Chế độ BE: cờ kê đơn theo thuốc trong danh mục - BE từ chối giá trị khác. */}
          <SwitchField form={form} name='isPrescriptionOnly' label='Thuốc kê đơn' locked={beMode} />
          <ControlledSwitch form={form} />
        </div>
      </div>
    </DrugFormSectionCard>
  )
}

/** Hàng thường: thẻ "Thông tin khác" (hãng, nước SX, quy cách — đều tuỳ chọn). BE không có nước SX cho hàng thường. */
export function GoodsFormOriginFields({ form }: { form: DrugForm }) {
  return (
    <DrugFormSectionCard title='Thông tin khác'>
      <div className={cardGrid}>
        <DrugFormManufacturerField form={form} />
        {!isProductFromBe() && (
          <TextField hint form={form} name='countryOfOrigin' label='Nước sản xuất' placeholder='Nhập nước sản xuất' />
        )}
        <TextField hint form={form} name='packaging' label='Quy cách' placeholder='VD: Hộp 50 cái' />
      </div>
    </DrugFormSectionCard>
  )
}

/**
 * BE 20/11 (D3): thuốc liên kết có `specialControlType` > 0 → cờ kiểm soát luôn bật, khoá, ghi chú theo danh mục; không có thì
 * dược sĩ tự bật / tắt như cũ.
 */
function ControlledSwitch({ form }: { form: DrugForm }) {
  const controlType = form.watch('catalogSpecialControlType')
  return (
    <div className='space-y-1'>
      <SwitchField form={form} name='isControlled' label='Thuốc kiểm soát đặc biệt' locked={Boolean(controlType)} />
      {controlType && <p className='text-muted-foreground text-xs'>Theo danh mục thuốc: {specialControlTypeName(controlType)}</p>}
    </div>
  )
}
