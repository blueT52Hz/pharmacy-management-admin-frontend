import { store } from '@/mocks/store'

/** Id chi nhánh seed mock — mọi dữ liệu mẫu (user, khách, kết nối DQG…) trỏ vào đây. */
export const SEED_BRANCH_IDS = ['b1', 'b2', 'b3'] as const

/**
 * Ghép chi nhánh seed với chi nhánh BE đang hoạt động theo thứ tự mã (CN001 ↔ b1…).
 * BE ít chi nhánh hơn (ví dụ user phạm vi chi nhánh chỉ thấy 1) → các id còn lại dồn về chi nhánh đầu.
 */
export function seedBranchMap(beActiveBranchIds: string[]): Map<string, string> {
  const map = new Map<string, string>()
  if (beActiveBranchIds.length === 0) return map
  SEED_BRANCH_IDS.forEach((id, i) => map.set(id, beActiveBranchIds[i] ?? beActiveBranchIds[0]))
  return map
}

/** Thay mọi chuỗi đúng bằng id cũ (kể cả trong mảng/đối tượng lồng nhau). Trả về giá trị mới. */
function replaceIds(value: unknown, map: Map<string, string>, depth: number): unknown {
  if (typeof value === 'string') return map.get(value) ?? value
  if (depth > 4 || value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map((v) => replaceIds(v, map, depth + 1))
  for (const [k, v] of Object.entries(value)) {
    ;(value as Record<string, unknown>)[k] = replaceIds(v, map, depth + 1)
  }
  return value
}

/**
 * Đổi id chi nhánh seed sang UUID BE trên TOÀN BỘ store mock (trừ `branches` — caller thay bằng danh sách
 * BE). Nhờ vậy user/khách/kết nối DQG… seed vẫn "thuộc" một chi nhánh thật và các màn mock không trống.
 */
export function remapSeedBranchIds(map: Map<string, string>): void {
  if (map.size === 0) return
  const record = store as unknown as Record<string, unknown>
  for (const key of Object.keys(record)) {
    if (key === 'branches') continue
    record[key] = replaceIds(record[key], map, 0)
  }
}
