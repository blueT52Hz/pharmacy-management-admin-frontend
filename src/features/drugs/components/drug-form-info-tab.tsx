import type { DrugCategory, DrugConversionInput, DrugListItem, Unit } from '@/api/contract'
import { DrugFormExtraFields } from './drug-form-extra-fields'
import { DrugFormFields } from './drug-form-fields'
import { DrugFormHiddenErrors, type DrugForm } from './drug-form-inputs'
import { DrugFormNationalFields, GoodsFormOriginFields } from './drug-form-national-fields'
import { DrugFormPriceCard } from './drug-form-price-card'
import { DrugFormUnitsSection } from './drug-form-units-section'
import { DrugFormStockCard } from './goods-form-stock-fields'
import { rowsAfterBaseUnitChange } from './drug-unit-conversion-utils'

/**
 * Tab "Thông tin" theo bố cục form Tạo thuốc của KiotViet:
 * khối đầu (mã, tên, nhóm + ảnh) rồi các thẻ thu gọn được — Giá vốn/giá bán, Thông tin thuốc,
 * Tồn kho, Vị trí/trọng lượng, Thiết lập đơn vị tính.
 */
export function DrugFormInfoTab({
  form, units, categories, currentRow, conversions, baseUnitId, onConversionsChange,
  conversionErrors, disabled,
}: {
  form: DrugForm
  units: Unit[]
  categories: DrugCategory[]
  currentRow?: DrugListItem
  conversions: DrugConversionInput[]
  baseUnitId: string
  onConversionsChange: (rows: DrugConversionInput[]) => void
  conversionErrors: string[]
  disabled: boolean
}) {
  const isUpdate = !!currentRow
  const isDrug = form.watch('type') === 'drug'
  // Đơn vị nhỏ nhất đổi (chọn tay hoặc điền từ DQG) → cùng một cách cập nhật bộ quy đổi: dòng gốc cũ đổi đơn vị, giữ giá.
  const changeBaseUnitRows = (unitId: string, oldId?: string) =>
    onConversionsChange(rowsAfterBaseUnitChange(form.getValues('conversions'), oldId, unitId))
  return (
    <div className='space-y-4'>
      {/* Lỗi của field không có ô ở loại hàng này (TYPE_LOCKED, field dược bị ẩn...). */}
      <DrugFormHiddenErrors
        form={form}
        names={isDrug ? ['type', 'trackLots', 'openingStock'] : ['type', 'isPrescriptionOnly', 'nationalDrugId']}
      />
      <DrugFormFields form={form} categories={categories} />
      <DrugFormPriceCard
        baseUnitId={baseUnitId}
        baseUnitName={units.find((u) => u.id === baseUnitId)?.name}
        conversions={conversions}
        onConversionsChange={onConversionsChange}
        avgCost={currentRow?.avgCost}
        disabled={disabled}
      />
      {isDrug ? (
        <DrugFormNationalFields
          form={form}
          units={units}
          isUpdate={isUpdate}
          onBaseUnitChange={changeBaseUnitRows}
          sharedProductCount={currentRow?.drugProductCount}
        />
      ) : (
        <GoodsFormOriginFields form={form} />
      )}
      <DrugFormStockCard
        form={form}
        isUpdate={isUpdate}
        lotsLocked={isUpdate && (currentRow?.qtyOnHand ?? 0) !== 0}
      />
      <DrugFormExtraFields form={form} />
      <DrugFormUnitsSection
        form={form}
        units={units}
        baseUnitId={baseUnitId}
        conversions={conversions}
        onConversionsChange={onConversionsChange}
        errors={conversionErrors}
        disabled={disabled}
        savedFactors={currentRow ? Object.fromEntries(currentRow.conversions.map((c) => [c.unitId, c.factor])) : undefined}
      />
    </div>
  )
}
