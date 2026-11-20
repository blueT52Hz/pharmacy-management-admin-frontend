import type { ColumnDef } from '@tanstack/react-table'

/**
 * Bỏ cột tiền khi người xem không có quyền xem giá nhập (BE 20/11, K8: các trường tiền trả `null`, adapter đọc thành 0).
 * Cột nhận diện bằng `accessorKey` hoặc `id`.
 */
export function withoutCostColumns<T>(
  cols: ColumnDef<T>[],
  seeCost: boolean,
  ids: readonly string[]
): ColumnDef<T>[] {
  if (seeCost) return cols
  const hidden = new Set(ids)
  return cols.filter((c) => {
    const key =
      'accessorKey' in c && c.accessorKey !== undefined
        ? String(c.accessorKey)
        : c.id
    return !(key && hidden.has(key))
  })
}
