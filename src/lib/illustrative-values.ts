/**
 * Giá trị minh hoạ TẤT ĐỊNH cho trường BE chưa có: cùng khoá → cùng giá trị, nên F5 không nhảy số.
 * Khoá nên gồm id bản ghi + tên trường, ví dụ `reg:<drugId>`.
 */

/** FNV-1a 32-bit — đủ trải đều cho mục đích minh hoạ, không dùng cho bảo mật. */
function hash(seedKey: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < seedKey.length; i++) {
    h ^= seedKey.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Số nguyên trong [min, max]. */
export function illustrativeInt(seedKey: string, min: number, max: number): number {
  return min + (hash(seedKey) % (max - min + 1))
}

export function illustrativePick<T>(seedKey: string, items: readonly T[]): T {
  return items[hash(seedKey) % items.length]
}

/** Số đăng ký kiểu Cục Quản lý Dược: `VD-12345-26`. */
export function illustrativeRegistration(seedKey: string): string {
  const prefix = illustrativePick(`${seedKey}:p`, ['VD', 'VN', 'QLĐB'] as const)
  const num = String(illustrativeInt(`${seedKey}:n`, 10000, 99999))
  const year = String(illustrativeInt(`${seedKey}:y`, 18, 26))
  return `${prefix}-${num}-${year}`
}
