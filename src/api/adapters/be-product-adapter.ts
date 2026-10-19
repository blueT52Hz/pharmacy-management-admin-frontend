import { z } from 'zod'
import { MAX_STOCK_DEFAULT, type Drug, type DrugUnitConversion } from '@/api/contract'
import { illustrativePick, illustrativeRegistration } from '@/lib/illustrative-values'
import { toFeDosageForm } from './dosage-form-map'

/**
 * Sản phẩm BE (`GET /product/:id`, `POST`/`PATCH` trả về cùng hình) → `Drug` + quy đổi của FE.
 * Trường BE chưa có được điền giá trị minh hoạ (xem `be-missing-fields.ts` — UI hiện kiểu "BE chưa có").
 */
const ref = z.object({ id: z.string(), code: z.string().nullish(), name: z.string() })

export const beProductUnitSchema = z.object({
  id: z.string(),
  conversionRate: z.number().int(),
  salePrice: z.number(),
  barcode: z.string().nullish(),
  isBaseUnit: z.boolean(),
  status: z.string().optional(),
  unit: z.object({ id: z.string(), code: z.string().nullish(), name: z.string() }),
})

export const beProductDetailSchema = z.object({
  id: z.string(),
  code: z.string(),
  barcode: z.string().nullish(),
  name: z.string(),
  imageUrls: z.array(z.string()).nullish(),
  categoryId: z.string(),
  manufacturerId: z.string().nullish(),
  baseUnitId: z.string(),
  activeIngredient: z.string().nullish(),
  strength: z.string().nullish(),
  dosageForm: z.string().nullish(),
  packagingSpec: z.string().nullish(),
  requiresPrescription: z.boolean(),
  indications: z.string().nullish(),
  dosageNote: z.string().nullish(),
  storageNote: z.string().nullish(),
  minStockLevel: z.number().int().nullish(),
  status: z.enum(['ACTIVE', 'INACTIVE']),
  createdAt: z.string(),
  category: ref.nullish(),
  manufacturer: ref.nullish(),
  units: z.array(beProductUnitSchema).default([]),
})
export type BeProductDetail = z.infer<typeof beProductDetailSchema>

const COUNTRIES = ['Việt Nam', 'Pháp', 'Đức', 'Ấn Độ', 'Hàn Quốc'] as const

/** Ngữ cảnh để điền giá trị minh hoạ: danh sách đường dùng (mock) và tên nhóm theo id. */
export type BridgeContext = { routeIds: readonly string[]; categoryNameById: Map<string, string> }

/** Nhóm có chữ "thuốc" → thuốc (theo lô); còn lại → hàng hoá. BE chưa có cột loại hàng. */
const isDrugCategory = (name?: string) => !!name && /thuốc/i.test(name)

export function toBridgedDrug(raw: unknown, ctx: BridgeContext): { drug: Drug; conversions: DrugUnitConversion[] } {
  const p = beProductDetailSchema.parse(raw)
  const categoryName = p.category?.name ?? ctx.categoryNameById.get(p.categoryId)
  const type = isDrugCategory(categoryName) ? 'drug' : 'goods'
  const minStock = p.minStockLevel ?? 0
  const drug: Drug = {
    id: p.id,
    code: p.code,
    name: p.name,
    // --- BE chưa có: giá trị minh hoạ, trung tính với logic mock (POS/nhập hàng) ---
    type,
    trackLots: type === 'drug',
    isControlled: false,
    routeId: ctx.routeIds[0],
    registrationNumber: type === 'drug' ? illustrativeRegistration(`reg:${p.id}`) : '',
    countryOfOrigin: illustrativePick(`country:${p.id}`, COUNTRIES),
    maxStock: minStock > 0 ? minStock * 10 : MAX_STOCK_DEFAULT,
    shortName: '',
    images: [],
    weight: undefined,
    weightUnit: 'g',
    locationIds: [],
    description: '',
    orderNote: '',
    // --- BE có ---
    genericName: p.activeIngredient ?? '',
    strength: p.strength ?? '',
    dosageForm: toFeDosageForm(p.dosageForm),
    packaging: p.packagingSpec ?? '',
    manufacturer: p.manufacturer?.name ?? '',
    manufacturerId: p.manufacturerId ?? null,
    categoryId: p.categoryId,
    baseUnitId: p.baseUnitId,
    isPrescriptionOnly: p.requiresPrescription,
    minStock,
    barcode: p.barcode ?? '',
    indications: p.indications ?? '',
    dosageNote: p.dosageNote ?? '',
    storageNote: p.storageNote ?? '',
    status: p.status === 'ACTIVE' ? 'active' : 'inactive',
    createdAt: p.createdAt,
  }
  // Đơn vị bán đã ngừng (status INACTIVE) không đưa vào quy đổi để POS/phiếu mock không bán được.
  const conversions: DrugUnitConversion[] = p.units.filter((u) => u.status !== 'INACTIVE').map((u) => ({
    id: u.id,
    drugId: p.id,
    unitId: u.unit.id,
    factor: u.conversionRate,
    sellPrice: u.salePrice,
    barcode: u.barcode ?? undefined,
    // BE chưa có: mặc định bán lẻ được.
    allowLooseSale: true,
  }))
  return { drug, conversions }
}
