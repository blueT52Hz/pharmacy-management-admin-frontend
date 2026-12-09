import type { DrugUnitConversion } from '@/api/contract'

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
