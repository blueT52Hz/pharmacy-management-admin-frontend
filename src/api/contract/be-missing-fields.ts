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

/**
 * Trường NCC mà BE (`/supplier`) chưa có (đợt 4): nhóm NCC, tên công ty xuất hoá đơn, CMND, tên người tạo.
 * Khi `supplier` thật, giá trị các trường này là rỗng/minh hoạ → UI hiện BeMissing, form khoá, không gửi.
 */
export const BE_MISSING_SUPPLIER_FIELDS = ['groupId', 'groupName', 'companyName', 'idNumber', 'createdByName'] as const
export type BeMissingSupplierField = (typeof BE_MISSING_SUPPLIER_FIELDS)[number]

/** Số liệu NCC suy từ phiếu nhập: chỉ có thật khi cả `goods-receipt` chạy thật (Phần C design đợt 4). */
export type SupplierDerivedField = 'totalPurchase' | 'currentDebt'

/**
 * Trường NCC này là "BE chưa có" trong cấu hình hiện tại. Tổng mua/Nợ: thiếu khi `supplier` thật mà
 * `goods-receipt` chưa thật (không có phiếu BE để tính).
 */
export const isSupplierFieldMissing = (field: BeMissingSupplierField | SupplierDerivedField): boolean => {
  if (!isRealDomain('supplier')) return false
  if (field === 'totalPurchase' || field === 'currentDebt') return !isRealDomain('goods-receipt')
  return (BE_MISSING_SUPPLIER_FIELDS as readonly string[]).includes(field)
}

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
