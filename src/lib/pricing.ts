import type { DrugUnitConversion, OutOfBookPolicy, PriceBookItem } from '@/api/contract'

/**
 * Điểm DUY NHẤT lấy giá bán CHUNG. Hiện giá dùng chung toàn hệ thống nên
 * branchId chưa được dùng — nhưng mọi màn hình gọi qua đây, nên khi cần
 * giá riêng theo chi nhánh thì chỉ sửa hàm này, không sửa POS và báo cáo.
 *
 * Trả null khi thuốc không bán ở đơn vị đó.
 */
export function resolveSellPrice(
  conversions: DrugUnitConversion[],
  unitId: string,
  _branchId?: string
): number | null {
  return conversions.find((c) => c.unitId === unitId)?.sellPrice ?? null
}

/** Bảng giá đủ để tính giá: danh sách giá + quy tắc hàng ngoài bảng. */
export type PriceBookRef = { items: PriceBookItem[]; outOfBookPolicy: OutOfBookPolicy }

/**
 * Giá theo bảng giá đang chọn — POS (client) và computeSalesLine (server) cùng gọi
 * hàm này nên giá hiển thị luôn khớp hoá đơn.
 * - null: hàng không bán ở đơn vị đó.
 * - outOfBook: hàng không có trong bảng; price = null khi bảng chặn (block), = giá chung khi allow/warn.
 */
export function resolveBookPrice(
  conversions: DrugUnitConversion[],
  drugId: string,
  unitId: string,
  book?: PriceBookRef
): { price: number | null; outOfBook: boolean } | null {
  const general = resolveSellPrice(conversions, unitId)
  if (general === null) return null
  if (!book) return { price: general, outOfBook: false }
  const item = book.items.find((i) => i.drugId === drugId && i.unitId === unitId)
  if (item) return { price: item.price, outOfBook: false }
  return { price: book.outOfBookPolicy === 'block' ? null : general, outOfBook: true }
}
