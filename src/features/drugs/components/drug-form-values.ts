import {
  MAX_STOCK_DEFAULT,
  type DrugConversionInput,
  type DrugType,
  type DrugWithUnits,
  type UpdateDrugInput,
} from '@/api/contract'

/** Giá trị form Tạo mới theo loại: thuốc luôn theo lô, hàng thường mặc định không. */
export function createDefaults(type: DrugType): UpdateDrugInput {
  return {
    type,
    trackLots: type === 'drug',
    code: '', name: '', genericName: '', strength: '', packaging: '',
    dosageForm: undefined, routeId: undefined,
    manufacturer: '', countryOfOrigin: '', registrationNumber: '',
    categoryId: '', baseUnitId: '',
    isPrescriptionOnly: false, isControlled: false,
    minStock: 0, maxStock: MAX_STOCK_DEFAULT,
    conversions: [], status: 'active',
    nationalDrugId: undefined, openingStock: undefined,
    // Trường Spec A2 — trọng lượng mặc định tính theo gam.
    barcode: '', shortName: '', images: [], weight: undefined, weightUnit: 'g',
    locationIds: [], description: '', orderNote: '',
    manufacturerId: null, indications: '', dosageNote: '', storageNote: '',
    catalogDrugId: undefined,
    catalogSpecialControlType: undefined,
  }
}

/** Lấy các trường form từ dòng đang sửa; bỏ id/drugId của conversion. */
export function toFormValues(row: DrugWithUnits): UpdateDrugInput {
  return {
    type: row.type, trackLots: row.trackLots,
    code: row.code, name: row.name, genericName: row.genericName, strength: row.strength,
    packaging: row.packaging, dosageForm: row.dosageForm, routeId: row.routeId,
    manufacturer: row.manufacturer, countryOfOrigin: row.countryOfOrigin,
    registrationNumber: row.registrationNumber, categoryId: row.categoryId, baseUnitId: row.baseUnitId,
    isPrescriptionOnly: row.isPrescriptionOnly, isControlled: row.isControlled,
    // updateDrugSchema bắt buộc status → truyền status hiện tại của dòng.
    minStock: row.minStock, maxStock: row.maxStock, status: row.status,
    // Tồn đầu chỉ có lúc tạo — sửa thì không gửi.
    nationalDrugId: row.nationalDrugId, openingStock: undefined,
    barcode: row.barcode, shortName: row.shortName, images: row.images,
    weight: row.weight, weightUnit: row.weightUnit, locationIds: row.locationIds,
    description: row.description, orderNote: row.orderNote,
    manufacturerId: row.manufacturerId ?? null,
    indications: row.indications ?? '', dosageNote: row.dosageNote ?? '', storageNote: row.storageNote ?? '',
    catalogDrugId: row.catalogDrugId,
    catalogSpecialControlType: row.catalogSpecialControlType,
    dosageFormText: row.dosageFormText ?? '',
    contraindications: row.contraindications ?? '',
    sideEffects: row.sideEffects ?? '',
    warnings: row.warnings ?? '',
    interactions: row.interactions ?? '',
    pregnancyLactation: row.pregnancyLactation ?? '',
    overdose: row.overdose ?? '',
    shelfLife: row.shelfLife ?? '',
    conversions: row.conversions.map((c) => ({
      unitId: c.unitId, factor: c.factor, allowLooseSale: c.allowLooseSale,
      sellPrice: c.sellPrice, barcode: c.barcode,
    })),
  }
}

/**
 * Giá trị điền sẵn khi "Sao chép": bỏ mã, mã vạch, số đăng ký (thuốc), mã DQG, liên kết danh mục thuốc (chọn lại
 * thuốc cho bản mới — chọn đúng thuốc cũ thì phải đổi quy cách đơn vị, BE chặn trùng); luôn đang kinh doanh.
 */
export function toCopyValues(row: DrugWithUnits): UpdateDrugInput {
  return {
    ...toFormValues(row),
    code: '',
    // Mã vạch là duy nhất — bản sao không được mang theo.
    barcode: '',
    registrationNumber: row.type === 'drug' ? '' : row.registrationNumber,
    nationalDrugId: undefined,
    catalogDrugId: undefined,
    status: 'active',
  }
}

/**
 * Bộ quy đổi sau khi đổi đơn vị gốc: dòng của đơn vị đó phải có hệ số 1.
 * Chưa có dòng → tái dùng dòng trống đầu tiên, không có thì thêm dòng mới.
 */
export function withBaseUnitRow(rows: DrugConversionInput[], unitId: string): DrugConversionInput[] {
  if (rows.some((r) => r.unitId === unitId)) {
    return rows.map((r) => (r.unitId === unitId ? { ...r, factor: 1 } : r))
  }
  const emptyIndex = rows.findIndex((r) => !r.unitId)
  if (emptyIndex >= 0) {
    return rows.map((r, i) => (i === emptyIndex ? { ...r, unitId, factor: 1 } : r))
  }
  return [...rows, { unitId, factor: 1, allowLooseSale: true, sellPrice: 0 }]
}
