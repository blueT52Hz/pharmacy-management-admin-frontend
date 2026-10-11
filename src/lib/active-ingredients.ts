import { normalizeVi } from './text'

/**
 * Tách danh sách hoạt chất từ trường genericName và chuẩn hoá từng cái.
 *
 * Seed có 'Paracetamol, Caffeine' và 'Amoxicillin, Acid clavulanic' — thuốc
 * phối hợp là chuyện bình thường. Nếu khớp cả chuỗi thì
 * 'Paracetamol, Caffeine' KHÔNG khớp cặp paracetamol × X và cảnh báo biến
 * mất hoàn toàn. Đây là lỗi im lặng nguy hiểm nhất của tính năng này.
 *
 * 'Vitamin B1, B6, B12' → ['vitamin b1', 'b6', 'b12'] — chấp nhận, vì các
 * vitamin này không nằm trong KB tương tác.
 */
export function parseIngredients(genericName: string): string[] {
  return genericName
    .split(/[,;+]/)
    .map((s) => normalizeVi(s.trim()))
    .filter((s) => s.length > 0)
}

/** Khoá cặp không phụ thuộc thứ tự, để tra KB. */
export function pairKey(a: string, b: string): string {
  return [a, b].sort().join('|')
}
