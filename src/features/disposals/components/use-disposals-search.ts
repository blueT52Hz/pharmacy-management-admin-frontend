import { getRouteApi } from '@tanstack/react-router'
import type { DisposalsParams } from '@/api/hooks/use-disposals'
import { datePresetRange } from '@/lib/date-presets'
import { isCustomDateRange } from '@/components/stock-doc/doc-date-filter-section'
import { DEFAULT_DP_STATUSES, type DisposalsSearch } from '../disposals-search'

const route = getRouteApi('/_authenticated/disposals/')

export const statusesOf = (s: DisposalsSearch) => s.statuses ?? DEFAULT_DP_STATUSES

/** Tham số gọi /disposals (trừ phân trang) — dùng chung cho bảng và Xuất file. */
export function disposalsParams(search: DisposalsSearch, branchId: string | null): DisposalsParams {
  const range = isCustomDateRange(search)
    ? { from: search.from, to: search.to }
    : datePresetRange(search.period ?? 'this-month')
  return {
    branchId,
    code: search.code?.trim() || undefined,
    ...range,
    statuses: statusesOf(search),
    createdBy: search.createdBy,
    issuerIds: search.issuerIds,
    productQ: search.productQ?.trim() || undefined,
    lotQ: search.lotQ?.trim() || undefined,
    sort: search.sort,
  }
}

/** Đọc/ghi bộ lọc trên URL; đổi lọc đưa về trang 1. */
export function useDisposalsSearch() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const patch = (next: Partial<DisposalsSearch>) =>
    navigate({ search: (prev: DisposalsSearch) => ({ ...prev, ...next, page: undefined, expand: undefined }), replace: true })
  // Bỏ lọc giữ pageSize + sắp xếp (sắp xếp không phải "lọc").
  const reset = () =>
    navigate({ search: (prev: DisposalsSearch) => ({ pageSize: prev.pageSize, sort: prev.sort }), replace: true })
  const activeCount = [
    isCustomDateRange(search) || (search.period && search.period !== 'this-month'),
    search.statuses,
    search.createdBy?.length,
    search.issuerIds?.length,
    search.productQ,
    search.lotQ,
  ].filter(Boolean).length
  return { search, patch, reset, activeCount }
}
