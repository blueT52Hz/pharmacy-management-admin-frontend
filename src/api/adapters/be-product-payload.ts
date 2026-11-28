import {
  MAX_STOCK_DEFAULT,
  type DrugConversionInput, type DuplicateResolution, type ManualDrugInput, type UpdateDrugInput,
} from '@/api/contract'
import { toBeDosageForm, type BeDosageForm } from './dosage-form-map'

/**
 * Giá trị form thuốc → body `POST/PATCH /product` của BE. Chỉ gửi trường BE có; trường "BE chưa có"
 * (tồn đầu) bị khoá trên form và KHÔNG gửi. Ảnh: caller tải ảnh mới lên trước (`uploadPendingImages`) rồi
 * truyền `imageUrls` đã có đường dẫn BE.
 *
 * Hoạt chất, hàm lượng, số đăng ký, nước SX, mã DQG là thông tin của THUỐC trong danh mục CSDL Dược: BE không còn
 * cột này trên sản phẩm (gửi lên là 400) — chỉ gửi `drugId`. Cờ kê đơn của hàng thuốc BE tự lấy theo thuốc.
 */
export type BeProductUnitInput = {
  unitId: string
  conversionRate: number
  salePrice: number
  barcode?: string
  isBaseUnit: boolean
  allowLooseSale: boolean
}

export type BeProductPayload = {
  code?: string
  barcode?: string | null
  name?: string
  categoryId?: string
  manufacturerId?: string | null
  baseUnitId?: string
  /** Thuốc trong danh mục CSDL Dược — bắt buộc với hàng thuốc, hàng thường không gửi. */
  drugId?: string
  dosageForm?: BeDosageForm | null
  packagingSpec?: string | null
  requiresPrescription?: boolean
  indications?: string | null
  dosageNote?: string | null
  storageNote?: string | null
  minStockLevel?: number
  status?: 'ACTIVE' | 'INACTIVE'
  /** Gửi khi tạo; PATCH chỉ gửi khi khác ban đầu (BE từ chối đổi loại). */
  type?: 'DRUG' | 'GOODS'
  trackBatches?: boolean
  routeId?: string | null
  isControlled?: boolean
  /** null = không giới hạn (form để mặc định MAX_STOCK_DEFAULT). */
  maxStockLevel?: number | null
  shortName?: string | null
  weight?: number | null
  weightUnit?: 'g' | 'kg'
  description?: string | null
  orderNote?: string | null
  /** Thay toàn bộ vị trí. */
  locationIds?: string[]
  /** Thay toàn bộ ảnh (đường dẫn BE). */
  imageUrls?: string[]
  units?: BeProductUnitInput[]
  /** Chỉ PATCH: sửa thuốc nhập tay (MANUAL) đang gắn, dùng chung cho mọi sản phẩm cùng thuốc. */
  drug?: ManualDrugInput
  /** Chỉ PATCH: gửi lại sau lỗi trùng số đăng ký (1616/1617) khi đổi số đăng ký trong khối `drug`. */
  resolution?: DuplicateResolution
}

/** Đơn vị gốc là dòng có `unitId === baseUnitId` (form đã ép hệ số 1). BE nhận giá nguyên đồng. */
export function toBeUnits(rows: DrugConversionInput[], baseUnitId: string): BeProductUnitInput[] {
  return rows.map((r) => ({
    unitId: r.unitId,
    conversionRate: r.factor,
    salePrice: Math.round(r.sellPrice),
    barcode: r.barcode?.trim() || undefined,
    isBaseUnit: r.unitId === baseUnitId,
    allowLooseSale: r.allowLooseSale,
  }))
}

const text = (v?: string | null) => v?.trim() || null

/** Các trường so sánh được giữa form và BE (không gồm units, locationIds, imageUrls — mảng so riêng). */
function scalarFields(v: UpdateDrugInput): Omit<BeProductPayload, 'units' | 'locationIds' | 'imageUrls'> {
  const isDrug = v.type === 'drug'
  return {
    type: isDrug ? 'DRUG' : 'GOODS',
    trackBatches: v.trackLots,
    code: v.code.trim().toUpperCase(),
    barcode: text(v.barcode),
    name: v.name.trim(),
    categoryId: v.categoryId,
    manufacturerId: v.manufacturerId ?? null,
    baseUnitId: v.baseUnitId,
    ...(isDrug ? { drugId: v.catalogDrugId } : { requiresPrescription: v.isPrescriptionOnly }),
    dosageForm: toBeDosageForm(v.dosageForm) ?? null,
    packagingSpec: text(v.packaging),
    indications: text(v.indications),
    dosageNote: text(v.dosageNote),
    storageNote: text(v.storageNote),
    minStockLevel: v.minStock,
    status: v.status === 'active' ? 'ACTIVE' : 'INACTIVE',
    routeId: v.routeId ?? null,
    // D3: thuốc thuộc danh mục kiểm soát thì BE khoá cờ — luôn gửi true (gửi false → 1002).
    isControlled: v.catalogControlType ? true : v.isControlled,
    maxStockLevel: v.maxStock >= MAX_STOCK_DEFAULT ? null : v.maxStock,
    shortName: text(v.shortName),
    weight: v.weight ?? null,
    weightUnit: v.weightUnit,
    description: text(v.description),
    orderNote: text(v.orderNote),
  }
}

/**
 * POST: bỏ trường null (BE create không nhận null cho trường tuỳ chọn). Không gửi `code`: mã hàng do BE tự sinh
 * (`SP` + số từ sequence) trong cùng transaction tạo hàng.
 */
export function toBeProductCreate(v: UpdateDrugInput, imageUrls: string[]): BeProductPayload {
  const scalars = Object.fromEntries(
    Object.entries(scalarFields(v)).filter(([key, value]) => value !== null && key !== 'code')
  ) as BeProductPayload
  return { ...scalars, locationIds: v.locationIds, imageUrls, units: toBeUnits(v.conversions, v.baseUnitId) }
}

/** So tập vị trí không theo thứ tự (form có thể đổi thứ tự khi bỏ/chọn lại). */
const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id))

/**
 * PATCH: chỉ trường đã đổi so với lúc mở form (`null` = xoá giá trị). Đổi đơn vị gốc hoặc bất kỳ dòng
 * đơn vị nào → gửi ĐỦ `units` (BE thay toàn bộ cấu hình đơn vị).
 */
export function toBeProductPatch(
  v: UpdateDrugInput,
  initial: UpdateDrugInput,
  /** Có = ảnh đã đổi (caller so `v.images` với `initial.images` rồi mới tải lên). */
  imageUrls?: string[],
  /** Thuốc nhập tay: khối `drug` (+ `resolution` khi gửi lại sau lỗi trùng) đi kèm PATCH khi có. */
  manual?: { drug?: ManualDrugInput; resolution?: DuplicateResolution }
): BeProductPayload {
  const next = scalarFields(v)
  const prev = scalarFields(initial)
  const out: BeProductPayload = {}
  for (const key of Object.keys(next) as (keyof typeof next)[]) {
    if (next[key] !== prev[key]) (out as Record<string, unknown>)[key] = next[key]
  }
  if (!sameIds(v.locationIds, initial.locationIds)) out.locationIds = v.locationIds
  if (imageUrls) out.imageUrls = imageUrls
  if (manual?.drug) out.drug = manual.drug
  if (manual?.drug && manual.resolution) out.resolution = manual.resolution
  const units = toBeUnits(v.conversions, v.baseUnitId)
  if (JSON.stringify(units) !== JSON.stringify(toBeUnits(initial.conversions, initial.baseUnitId))) {
    out.units = units
  }
  return out
}
