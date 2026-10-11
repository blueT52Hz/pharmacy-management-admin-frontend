import type { FilterFn } from '@tanstack/react-table'

import { normalizeVi } from '@/lib/text'

/**
 * Tạo hàm lọc global cho bảng lọc ở client: khớp nếu bất kỳ trường nào chứa
 * chuỗi tìm. Hàm được gọi một lần cho mỗi cột lọc được nên chỉ cần đúng ở mức dòng.
 */
export function createTextGlobalFilter<T>(
  getFields: (row: T) => (string | undefined)[]
): FilterFn<T> {
  return (row, _columnId, filterValue) => {
    const q = normalizeVi(String(filterValue ?? '').trim())
    if (!q) return true
    return getFields(row.original).some((f) => !!f && normalizeVi(f).includes(q))
  }
}

/** Giá trị cột `isActive` dùng cho facet filter trạng thái. */
export const activeStatusValue = (isActive: boolean) =>
  isActive ? 'active' : 'inactive'
