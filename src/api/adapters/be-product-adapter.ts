import { z } from 'zod'
import { MAX_DRUG_IMAGES, specialControlTypeSchema, MAX_STOCK_DEFAULT, type Drug, type DrugUnitConversion } from '@/api/contract'
import { toImageSrc } from './be-product-images'
import { toFeDosageForm } from './dosage-form-map'

/**
 * Sản phẩm BE (`GET /product/:id`, `POST`/`PATCH` trả về cùng hình) → `Drug` + quy đổi của FE.
 * Trường BE chưa có được điền giá trị trung tính (xem `be-missing-fields.ts` — UI hiện kiểu "BE chưa có").
 */
const ref = z.object({ id: z.string(), code: z.string().nullish(), name: z.string() })

/**
 * Thuốc liên kết trong danh mục CSDL Dược — nguồn duy nhất của hoạt chất, hàm lượng, số đăng ký, nước SX, mã DQG
 * (BE không lưu trùng trên sản phẩm). Danh sách `GET /product` chỉ trả vài trường, chi tiết trả đủ.
 */
const beLinkedDrugSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  ingredients: z.string().nullish(),
  strength: z.string().nullish(),
  registrationNumber: z.string().nullish(),
  countryOfOrigin: z.string().nullish(),
  specialControlType: specialControlTypeSchema.nullish(),
  // Chỉ chi tiết sản phẩm mới có các trường dưới; danh sách và dữ liệu cũ thiếu thì để undefined.
  isPrescription: z.boolean().nullish(),
  source: z.enum(['DQG', 'MANUAL']).nullish(),
  interactions: z.string().nullish(),
  pregnancyLactation: z.string().nullish(),
  overdose: z.string().nullish(),
  shelfLife: z.string().nullish(),
  dosageFormText: z.string().nullish(),
  contraindications: z.string().nullish(),
  sideEffects: z.string().nullish(),
  warnings: z.string().nullish(),
  leafletImageUrls: z.array(z.string()).nullish(),
})

export const beProductUnitSchema = z.object({
  id: z.string(),
  conversionRate: z.number().int(),
  salePrice: z.number(),
  barcode: z.string().nullish(),
  isBaseUnit: z.boolean(),
  allowLooseSale: z.boolean().default(true),
  nationalUnitCode: z.string().nullish(),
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
  drug: beLinkedDrugSchema.nullish(),
  /** Số sản phẩm chưa xoá gắn cùng thuốc (0 khi chưa gắn thuốc). */
  drugProductCount: z.number().int().nullish(),
  dosageForm: z.string().nullish(),
  packagingSpec: z.string().nullish(),
  requiresPrescription: z.boolean(),
  indications: z.string().nullish(),
  dosageNote: z.string().nullish(),
  storageNote: z.string().nullish(),
  minStockLevel: z.number().int().nullish(),
  status: z.enum(['ACTIVE', 'INACTIVE']),
  type: z.enum(['DRUG', 'GOODS']),
  trackBatches: z.boolean(),
  isControlled: z.boolean().default(false),
  maxStockLevel: z.number().int().nullish(),
  shortName: z.string().nullish(),
  // Prisma Decimal ra JSON dạng chuỗi ("1.5").
  weight: z.coerce.number().nullish(),
  weightUnit: z.enum(['g', 'kg']).catch('g'),
  description: z.string().nullish(),
  orderNote: z.string().nullish(),
  isFavourite: z.boolean().default(false),
  routeId: z.string().nullish(),
  createdAt: z.string(),
  category: ref.nullish(),
  manufacturer: ref.nullish(),
  units: z.array(beProductUnitSchema).default([]),
  // Chỉ có ở chi tiết (`GET /product/:id`); bảng nối product_locations.
  locations: z.array(z.object({ location: z.object({ id: z.string(), name: z.string() }) })).default([]),
})
export type BeProductDetail = z.infer<typeof beProductDetailSchema>

export function toBridgedDrug(raw: unknown): { drug: Drug; conversions: DrugUnitConversion[] } {
  const p = beProductDetailSchema.parse(raw)
  const type = p.type === 'DRUG' ? 'drug' : 'goods'
  const drug: Drug = {
    id: p.id,
    code: p.code,
    name: p.name,
    // FE tối đa 5 ảnh; BE nhận 10 (URL ngoài nhập qua API khác).
    images: (p.imageUrls ?? []).slice(0, MAX_DRUG_IMAGES).map(toImageSrc),
    type,
    trackLots: p.trackBatches,
    locationIds: p.locations.map((l) => l.location.id),
    isControlled: p.isControlled,
    routeId: p.routeId ?? undefined,
    registrationNumber: p.drug?.registrationNumber ?? '',
    countryOfOrigin: p.drug?.countryOfOrigin ?? '',
    maxStock: p.maxStockLevel ?? MAX_STOCK_DEFAULT,
    shortName: p.shortName ?? '',
    weight: p.weight ?? undefined,
    weightUnit: p.weightUnit,
    description: p.description ?? '',
    orderNote: p.orderNote ?? '',
    isFavourite: p.isFavourite,
    catalogDrugId: p.drug?.id,
    catalogSpecialControlType: p.drug?.specialControlType || undefined,
    drugSource: p.drug?.source ?? undefined,
    dosageFormText: p.drug?.dosageFormText ?? undefined,
    interactions: p.drug?.interactions ?? undefined,
    pregnancyLactation: p.drug?.pregnancyLactation ?? undefined,
    overdose: p.drug?.overdose ?? undefined,
    shelfLife: p.drug?.shelfLife ?? undefined,
    contraindications: p.drug?.contraindications ?? undefined,
    sideEffects: p.drug?.sideEffects ?? undefined,
    warnings: p.drug?.warnings ?? undefined,
    leafletImageUrls: p.drug?.leafletImageUrls?.map(toImageSrc),
    drugProductCount: p.drugProductCount ?? undefined,
    drugName: p.drug?.name,
    nationalDrugId: p.drug?.code,
    genericName: p.drug?.ingredients ?? '',
    strength: p.drug?.strength ?? '',
    dosageForm: toFeDosageForm(p.dosageForm),
    packaging: p.packagingSpec ?? '',
    manufacturer: p.manufacturer?.name ?? '',
    manufacturerId: p.manufacturerId ?? null,
    categoryId: p.categoryId,
    baseUnitId: p.baseUnitId,
    // Thuốc nhập tay: form sửa gửi lại cờ kê đơn của THUỐC trong khối `drug` - đọc đúng cờ đó (BE đồng bộ cờ sản phẩm theo).
    isPrescriptionOnly: p.drug?.source === 'MANUAL' ? (p.drug.isPrescription ?? p.requiresPrescription) : p.requiresPrescription,
    minStock: p.minStockLevel ?? 0,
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
    allowLooseSale: u.allowLooseSale,
    nationalUnitId: u.nationalUnitCode ?? undefined,
  }))
  return { drug, conversions }
}
