import { containsVi } from '@/lib/text'

/** Cắt trang cho handler. page bắt đầu từ 1. */
export function paginate<T>(items: T[], page: number, pageSize: number) {
  const start = (page - 1) * pageSize
  return {
    items: items.slice(start, start + pageSize),
    total: items.length,
    page,
    pageSize,
  }
}

/** So khớp không phân biệt dấu và hoa thường — tìm "paracetamol" ra "Paracetamol". */
export function matchesText(haystack: string, needle: string): boolean {
  return containsVi(haystack, needle)
}
