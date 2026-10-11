import type {
  DosageForm,
  DrugWithUnits,
  UpdateDrugInput,
} from '@/api/contract'

export const CREATE_DEFAULTS: UpdateDrugInput = {
  code: '',
  name: '',
  genericName: '',
  strength: '',
  dosageForm: '' as DosageForm, // chưa chọn — zod sẽ báo lỗi khi submit
  manufacturer: '',
  countryOfOrigin: '',
  registrationNumber: '',
  categoryId: '',
  baseUnitId: '',
  isPrescriptionOnly: false,
  isControlled: false,
  conversions: [],
  status: 'active',
}

/** Lấy các trường form từ dòng đang sửa; bỏ id/drugId của conversion. */
export function toFormValues(row: DrugWithUnits): UpdateDrugInput {
  return {
    code: row.code,
    name: row.name,
    genericName: row.genericName,
    strength: row.strength,
    dosageForm: row.dosageForm,
    manufacturer: row.manufacturer,
    countryOfOrigin: row.countryOfOrigin,
    registrationNumber: row.registrationNumber,
    categoryId: row.categoryId,
    baseUnitId: row.baseUnitId,
    isPrescriptionOnly: row.isPrescriptionOnly,
    isControlled: row.isControlled,
    // updateDrugSchema bắt buộc status → truyền status hiện tại của dòng.
    status: row.status,
    conversions: row.conversions.map((c) => ({
      unitId: c.unitId,
      factor: c.factor,
      allowLooseSale: c.allowLooseSale,
      sellPrice: c.sellPrice,
      barcode: c.barcode,
    })),
  }
}
