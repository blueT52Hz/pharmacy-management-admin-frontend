import type { DqgMappingRow } from '@/api/contract'

/** unitId -> mã đơn vị quốc gia đang hiện lúc mở (gồm cả mã kế thừa từ danh mục Đơn vị tính). */
export function initialUnitMap(
  units: DqgMappingRow['units']
): Record<string, string> {
  return Object.fromEntries(
    units.flatMap((u) =>
      u.nationalUnitId ? [[u.unitId, u.nationalUnitId]] : []
    )
  )
}

/**
 * Chỉ các đơn vị người dùng thật sự chọn/đổi mã so với lúc mở. Không gửi đơn vị không đụng tới, nhất là mã kế thừa
 * chưa đổi (BE giữ nguyên đơn vị không có trong danh sách gửi lên).
 */
export function changedUnitPayload(
  units: DqgMappingRow['units'],
  current: Record<string, string>
): { unitId: string; nationalUnitId: string }[] {
  const initial = initialUnitMap(units)
  return Object.entries(current)
    .filter(([unitId, code]) => code && code !== initial[unitId])
    .map(([unitId, nationalUnitId]) => ({ unitId, nationalUnitId }))
}
