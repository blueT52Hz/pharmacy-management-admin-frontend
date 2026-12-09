import { getRouteApi } from '@tanstack/react-router'
import type { PriceRowsParams } from '@/api/hooks/use-price-books'
import type { PriceBookSearch } from '../price-book-search'

const route = getRouteApi('/_authenticated/price-book/')

/** Tham số gọi rows/grouped-rows (trừ phân trang) — dùng chung cho bảng và Xuất file. */
export function priceRowsParams(search: PriceBookSearch): PriceRowsParams {
  return {
    codes: search.codes,
    code: search.code?.trim() || undefined,
    name: search.name?.trim() || undefined,
    categoryIds: search.categoryIds,
  }
}

/** Số bộ lọc đang áp (cột Bộ lọc): chỉ Nhóm hàng. */
export const activeFilterCount = (search: PriceBookSearch) => (search.categoryIds?.length ? 1 : 0)

export function usePriceBookSearch() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const patch = (next: Partial<PriceBookSearch>) =>
    navigate({ search: (prev: PriceBookSearch) => ({ ...prev, ...next, page: undefined }), replace: true })
  // Bỏ lọc giữ lại pageSize (không phải "lọc").
  const reset = () => navigate({ search: (prev: PriceBookSearch) => ({ pageSize: prev.pageSize }), replace: true })
  return { search, patch, reset, activeCount: activeFilterCount(search) }
}
