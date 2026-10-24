import { isRealDomain } from '@/api/real-domains'

/**
 * Trường FE hiển thị mà BE (`/product`) chưa có. Khi domain `product` chạy thật, giá trị của các trường
 * này là minh hoạ (cầu nối/mock sinh ra) → UI hiện kiểu "BE chưa có", form khoá và không gửi lên.
 * Đây cũng là danh sách việc còn thiếu ở BE.
 */
// Đã có ở BE (vòng 2, migration 20261024010000 + 20261024020000): loại hàng, quản lý lô, vị trí, thuốc kiểm soát,
// đường dùng, số đăng ký, nước SX, tồn tối đa, tên viết tắt, trọng lượng, mô tả, ghi chú đặt hàng, yêu thích,
// mã DQG, ảnh (`POST /product-image`), tồn đầu (`POST /stock/opening`); đơn vị: bán lẻ, mã đơn vị QG.
export const BE_MISSING_DRUG_FIELDS = [
  // Số liệu kho/giá vốn ở danh sách: mock sinh từ tồn minh hoạ.
  'qtyOnHand', 'avgCost', 'lastPurchaseCost', 'stockoutDate',
] as const
export type BeMissingDrugField = (typeof BE_MISSING_DRUG_FIELDS)[number]

export const BE_MISSING_CONVERSION_FIELDS = [] as const
export type BeMissingConversionField = (typeof BE_MISSING_CONVERSION_FIELDS)[number]

const missing = new Set<string>([...BE_MISSING_DRUG_FIELDS, ...BE_MISSING_CONVERSION_FIELDS])

/** Thuốc đang chạy BE thật (cầu nối danh mục bật). */
export const isProductFromBe = () => isRealDomain('product')

/**
 * Số liệu kho/giá vốn ở danh sách thuốc: khi `stock` thật (đợt 5, R13) chúng suy từ lô BE qua cầu nối kho
 * (tồn = tổng lô, giá vốn = bình quân `importPrice` lô còn tồn) → không còn minh hoạ.
 */
const STOCK_DERIVED_FIELDS = new Set<string>(['qtyOnHand', 'avgCost', 'lastPurchaseCost'])

/** Trường này là giá trị minh hoạ (BE chưa có) trong cấu hình hiện tại. */
export const isBeMissing = (field: BeMissingDrugField | BeMissingConversionField) => {
  if (!isProductFromBe() || !missing.has(field)) return false
  if (STOCK_DERIVED_FIELDS.has(field)) return !isRealDomain('stock')
  // Dự kiến hết hàng: tồn từ lô BE + bán 30 ngày từ sổ kho BE (cầu nối nạp khi `sales-order` thật).
  if (field === 'stockoutDate') return !(isRealDomain('stock') && isRealDomain('sales-order'))
  return true
}
