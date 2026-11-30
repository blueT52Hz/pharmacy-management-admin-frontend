import { getRouteApi } from '@tanstack/react-router'
import type { StockCountsParams } from '@/api/hooks/use-stock-counts'
import { datePresetRange } from '@/lib/date-presets'
import { isCustomDateRange } from '@/components/stock-doc/doc-date-filter-section'
import { DEFAULT_STATUSES, type StockCountsSearch } from '../stock-counts-search'

const route = getRouteApi('/_authenticated/stock-counts/')

export const isCustomRange = (s: StockCountsSearch) => isCustomDateRange(s)
export const statusesOf = (s: StockCountsSearch) => s.statuses ?? DEFAULT_STATUSES

/** Tham số gọi /stock-counts (trừ phân trang) — dùng chung cho bảng và Xuất file. */
export function stockCountsParams(search: StockCountsSearch, branchId: string | null): StockCountsParams {
  const range = isCustomRange(search)
    ? { from: search.from, to: search.to }
    : datePresetRange(search.period ?? 'this-month')
  return {
    branchId,
    code: search.code?.trim() || undefined,
    ...range,
    statuses: statusesOf(search),
    createdBy: search.createdBy,
    product: search.product?.trim() || undefined,
    lot: search.lot?.trim() || undefined,
    sort: search.sort,
  }
}

/** Đọc/ghi bộ lọc trên URL; đổi lọc đưa về trang 1. */
export function useStockCountsSearch() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const patch = (next: Partial<StockCountsSearch>) =>
    navigate({ search: (prev: StockCountsSearch) => ({ ...prev, ...next, page: undefined, expand: undefined }), replace: true })
  // Bỏ lọc giữ pageSize + thứ tự sắp xếp (sắp xếp không phải là "lọc").
  const reset = () =>
    navigate({ search: (prev: StockCountsSearch) => ({ pageSize: prev.pageSize, sort: prev.sort }), replace: true })
  const activeCount = [
    isCustomRange(search) || (search.period && search.period !== 'this-month'),
    search.statuses,
    search.createdBy?.length,
  ].filter(Boolean).length
  return { search, patch, reset, activeCount }
}
