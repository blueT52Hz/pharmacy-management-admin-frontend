import { isRealDomain } from '@/api/real-domains'

/**
 * Trường FE hiển thị mà BE (`/product`) chưa có. Khi domain `product` chạy thật, giá trị của các trường
 * này là minh hoạ (cầu nối/mock sinh ra) → UI hiện kiểu "BE chưa có", form khoá và không gửi lên.
 * Đây cũng là danh sách việc còn thiếu ở BE.
 */
export const BE_MISSING_DRUG_FIELDS = [
  'type', 'trackLots', 'isControlled', 'routeId', 'registrationNumber', 'countryOfOrigin', 'maxStock',
  'shortName', 'weight', 'weightUnit', 'locationIds', 'description', 'orderNote',
  'isFavourite', 'nationalDrugId', 'images', 'openingStock',
  // Số liệu kho/giá vốn ở danh sách: mock sinh từ tồn minh hoạ.
  'qtyOnHand', 'avgCost', 'lastPurchaseCost', 'stockoutDate',
] as const
export type BeMissingDrugField = (typeof BE_MISSING_DRUG_FIELDS)[number]

export const BE_MISSING_CONVERSION_FIELDS = ['allowLooseSale', 'nationalUnitId'] as const
export type BeMissingConversionField = (typeof BE_MISSING_CONVERSION_FIELDS)[number]

const missing = new Set<string>([...BE_MISSING_DRUG_FIELDS, ...BE_MISSING_CONVERSION_FIELDS])

/** Thuốc đang chạy BE thật (cầu nối danh mục bật). */
export const isProductFromBe = () => isRealDomain('product')

/**
 * Số liệu kho/giá vốn ở danh sách thuốc: khi `stock` thật (đợt 5, R13) chúng suy từ lô BE qua cầu nối kho
 * (tồn = tổng lô, giá vốn = bình quân `importPrice` lô còn tồn) → không còn minh hoạ. `stockoutDate` vẫn thiếu.
 */
const STOCK_DERIVED_FIELDS = new Set<string>(['qtyOnHand', 'avgCost', 'lastPurchaseCost'])

/** Trường này là giá trị minh hoạ (BE chưa có) trong cấu hình hiện tại. */
export const isBeMissing = (field: BeMissingDrugField | BeMissingConversionField) =>
  isProductFromBe() && missing.has(field) && !(isRealDomain('stock') && STOCK_DERIVED_FIELDS.has(field))
