import { getRouteApi } from '@tanstack/react-router'
import { DRUG_ADVANCED_SEARCH_KEYS, type DrugAdvancedSearchKey } from '@/api/contract'
import type { UseDrugsParams } from '@/api/hooks/use-drugs'
import type { NavigateFn } from '@/hooks/use-table-url-state'
import type { ProductsSearch } from '../products-search'
import { useProductsScreen } from './products-screen'

const catalogRoute = getRouteApi('/_authenticated/products/')
const branchRoute = getRouteApi('/_authenticated/branch-products/')

/**
 * Search + navigate của màn hàng hoá đang mở (2 route cùng schema `productsSearchSchema`). Màn cố định suốt vòng đời
 * component nên thứ tự hook không đổi.
 */
export function useProductsRoute(): { search: ProductsSearch; navigate: NavigateFn } {
  const route = useProductsScreen() === 'branch' ? branchRoute : catalogRoute
  // Ép về kiểu route Danh mục: hai route cùng schema search, chỉ khác đường dẫn (runtime vẫn dùng đúng route).
  const api = route as typeof catalogRoute
  const search = api.useSearch()
  const navigate = api.useNavigate() as unknown as NavigateFn
  return { search, navigate }
}

/** Chỉ các ô tìm nâng cao có giá trị — để gửi API (chuỗi rỗng không gửi). */
export function advancedSearchParams(search: ProductsSearch): Partial<Record<DrugAdvancedSearchKey, string>> {
  const out: Partial<Record<DrugAdvancedSearchKey, string>> = {}
  for (const k of DRUG_ADVANCED_SEARCH_KEYS) {
    const v = search[k]?.trim()
    if (v) out[k] = v
  }
  return out
}

/**
 * Tham số gọi /drugs (trừ phân trang) từ URL — dùng chung cho bảng và "Xuất file"
 * để file xuất ra đúng bằng những gì đang lọc/sắp xếp.
 */
export function productsQueryParams(
  search: ProductsSearch, q: string, branchId: string | null
): Omit<UseDrugsParams, 'page' | 'pageSize'> {
  return {
    q: q || undefined,
    searchField: search.searchField,
    categoryIds: search.categoryIds,
    dosageForms: search.dosageForms,
    // Không có statuses trên URL = chỉ hàng đang kinh doanh (mặc định KiotViet).
    statuses: search.statuses ?? ['active'],
    types: search.types,
    supplierIds: search.supplierIds,
    stockFilter: search.stock,
    stockOp: search.stock === 'custom' ? (search.stockOp ?? 'lt') : undefined,
    stockValue: search.stock === 'custom' ? search.stockValue : undefined,
    createdFrom: search.createdFrom,
    createdTo: search.createdTo,
    locationIds: search.locationIds,
    ...advancedSearchParams(search),
    isPrescriptionOnly: search.rx === undefined ? undefined : search.rx === 'true',
    trackLots: search.lots === undefined ? undefined : search.lots === 'true',
    branchId: branchId ?? undefined,
    sortBy: search.sortBy,
    sortDir: search.sortBy ? (search.sortDir ?? 'asc') : undefined,
  }
}

/** Đọc/ghi bộ lọc trên URL. Mọi thay đổi lọc đưa về trang 1. */
export function useProductsSearch() {
  const { search, navigate } = useProductsRoute()
  // Danh mục không có bộ lọc NCC/Tồn kho → không đếm (link cũ có thể còn tham số này trên URL).
  const branchScreen = useProductsScreen() === 'branch'
  const patch = (next: Partial<ProductsSearch>) =>
    navigate({ search: (prev) => ({ ...prev, ...next, page: undefined }), replace: true })
  // "Bỏ lọc" xoá cả bộ lọc mới và 7 ô tìm nâng cao (chỉ giữ pageSize).
  const reset = () =>
    navigate({ search: (prev) => ({ pageSize: prev.pageSize }), replace: true })
  const activeCount = [
    search.categoryIds?.length, search.dosageForms?.length, search.types?.length,
    branchScreen && search.supplierIds?.length, search.statuses?.length,
    // 'custom' chưa nhập số thì chưa tính là đang lọc
    branchScreen && search.stock && search.stock !== 'all' && (search.stock !== 'custom' || search.stockValue !== undefined),
    search.rx, search.lots,
    search.createdFrom || search.createdTo, search.locationIds?.length,
  ].filter(Boolean).length
  const advancedCount = Object.keys(advancedSearchParams(search)).length
  return { search, patch, reset, activeCount, advancedCount }
}
