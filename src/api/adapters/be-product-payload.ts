import type { DrugConversionInput, UpdateDrugInput } from '@/api/contract'
import { toBeDosageForm, type BeDosageForm } from './dosage-form-map'

/**
 * Giá trị form thuốc → body `POST/PATCH /product` của BE. Chỉ gửi trường BE có; trường "BE chưa có"
 * (loại hàng, số đăng ký, đường dùng, vị trí…) bị khoá trên form và KHÔNG gửi.
 */
export type BeProductUnitInput = {
  unitId: string
  conversionRate: number
  salePrice: number
  barcode?: string
  isBaseUnit: boolean
}

export type BeProductPayload = {
  code?: string
  barcode?: string | null
  name?: string
  categoryId?: string
  manufacturerId?: string | null
  baseUnitId?: string
  activeIngredient?: string | null
  strength?: string | null
  dosageForm?: BeDosageForm | null
  packagingSpec?: string | null
  requiresPrescription?: boolean
  indications?: string | null
  dosageNote?: string | null
  storageNote?: string | null
  minStockLevel?: number
  status?: 'ACTIVE' | 'INACTIVE'
  units?: BeProductUnitInput[]
}

/** Đơn vị gốc là dòng có `unitId === baseUnitId` (form đã ép hệ số 1). BE nhận giá nguyên đồng. */
export function toBeUnits(rows: DrugConversionInput[], baseUnitId: string): BeProductUnitInput[] {
  return rows.map((r) => ({
    unitId: r.unitId,
    conversionRate: r.factor,
    salePrice: Math.round(r.sellPrice),
    barcode: r.barcode?.trim() || undefined,
    isBaseUnit: r.unitId === baseUnitId,
  }))
}

const text = (v?: string | null) => v?.trim() || null

/** Các trường so sánh được giữa form và BE (không gồm units). */
function scalarFields(v: UpdateDrugInput): Omit<BeProductPayload, 'units'> {
  return {
    code: v.code.trim().toUpperCase(),
    barcode: text(v.barcode),
    name: v.name.trim(),
    categoryId: v.categoryId,
    manufacturerId: v.manufacturerId ?? null,
    baseUnitId: v.baseUnitId,
    activeIngredient: text(v.genericName),
    strength: text(v.strength),
    dosageForm: toBeDosageForm(v.dosageForm) ?? null,
    packagingSpec: text(v.packaging),
    requiresPrescription: v.isPrescriptionOnly,
    indications: text(v.indications),
    dosageNote: text(v.dosageNote),
    storageNote: text(v.storageNote),
    minStockLevel: v.minStock,
    status: v.status === 'active' ? 'ACTIVE' : 'INACTIVE',
  }
}

/** POST: bỏ trường null (BE create không nhận null cho trường tuỳ chọn). */
export function toBeProductCreate(v: UpdateDrugInput): BeProductPayload {
  const scalars = Object.fromEntries(
    Object.entries(scalarFields(v)).filter(([, value]) => value !== null)
  ) as BeProductPayload
  return { ...scalars, units: toBeUnits(v.conversions, v.baseUnitId) }
}

/**
 * PATCH: chỉ trường đã đổi so với lúc mở form (`null` = xoá giá trị). Đổi đơn vị gốc hoặc bất kỳ dòng
 * đơn vị nào → gửi ĐỦ `units` (BE thay toàn bộ cấu hình đơn vị).
 */
export function toBeProductPatch(v: UpdateDrugInput, initial: UpdateDrugInput): BeProductPayload {
  const next = scalarFields(v)
  const prev = scalarFields(initial)
  const out: BeProductPayload = {}
  for (const key of Object.keys(next) as (keyof typeof next)[]) {
    if (next[key] !== prev[key]) (out as Record<string, unknown>)[key] = next[key]
  }
  const units = toBeUnits(v.conversions, v.baseUnitId)
  if (JSON.stringify(units) !== JSON.stringify(toBeUnits(initial.conversions, initial.baseUnitId))) {
    out.units = units
  }
  return out
}
