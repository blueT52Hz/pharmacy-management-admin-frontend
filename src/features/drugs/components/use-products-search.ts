import { getRouteApi } from '@tanstack/react-router'
import { DRUG_ADVANCED_SEARCH_KEYS, type DrugAdvancedSearchKey } from '@/api/contract'
import type { ProductsSearch } from '../products-search'

const route = getRouteApi('/_authenticated/products/')

/** Chỉ các ô tìm nâng cao có giá trị — để gửi API (chuỗi rỗng không gửi). */
export function advancedSearchParams(search: ProductsSearch): Partial<Record<DrugAdvancedSearchKey, string>> {
  const out: Partial<Record<DrugAdvancedSearchKey, string>> = {}
  for (const k of DRUG_ADVANCED_SEARCH_KEYS) {
    const v = search[k]?.trim()
    if (v) out[k] = v
  }
  return out
}

/** Đọc/ghi bộ lọc trên URL. Mọi thay đổi lọc đưa về trang 1. */
export function useProductsSearch() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const patch = (next: Partial<ProductsSearch>) =>
    navigate({ search: (prev: ProductsSearch) => ({ ...prev, ...next, page: undefined }), replace: true })
  // "Bỏ lọc" xoá cả bộ lọc mới và 7 ô tìm nâng cao (chỉ giữ pageSize).
  const reset = () =>
    navigate({ search: (prev: ProductsSearch) => ({ pageSize: prev.pageSize }), replace: true })
  const activeCount = [
    search.categoryIds?.length, search.dosageForms?.length, search.types?.length,
    search.supplierIds?.length, search.statuses?.length,
    // 'custom' chưa nhập số thì chưa tính là đang lọc
    search.stock && search.stock !== 'all' && (search.stock !== 'custom' || search.stockValue !== undefined), search.rx, search.lots,
    search.createdFrom || search.createdTo, search.locationIds?.length,
  ].filter(Boolean).length
  const advancedCount = Object.keys(advancedSearchParams(search)).length
  return { search, patch, reset, activeCount, advancedCount }
}
