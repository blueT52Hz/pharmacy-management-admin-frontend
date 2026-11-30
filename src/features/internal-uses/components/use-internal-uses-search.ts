import { getRouteApi } from '@tanstack/react-router'
import type { InternalUsesParams } from '@/api/hooks/use-internal-uses'
import { datePresetRange } from '@/lib/date-presets'
import { isCustomDateRange } from '@/components/stock-doc/doc-date-filter-section'
import { DEFAULT_IU_STATUSES, type InternalUsesSearch } from '../internal-uses-search'

const route = getRouteApi('/_authenticated/internal-uses/')

export const statusesOf = (s: InternalUsesSearch) => s.statuses ?? DEFAULT_IU_STATUSES

/** Tham số gọi /internal-uses (trừ phân trang) — dùng chung cho bảng và Xuất file. */
export function internalUsesParams(search: InternalUsesSearch, branchId: string | null): InternalUsesParams {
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
    typeIds: search.typeIds,
    receiverIds: search.receiverIds,
    sort: search.sort,
  }
}

/** Đọc/ghi bộ lọc trên URL; đổi lọc đưa về trang 1. */
export function useInternalUsesSearch() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const patch = (next: Partial<InternalUsesSearch>) =>
    navigate({ search: (prev: InternalUsesSearch) => ({ ...prev, ...next, page: undefined, expand: undefined }), replace: true })
  // Bỏ lọc giữ pageSize + sắp xếp (sắp xếp không phải "lọc").
  const reset = () =>
    navigate({ search: (prev: InternalUsesSearch) => ({ pageSize: prev.pageSize, sort: prev.sort }), replace: true })
  const activeCount = [
    isCustomDateRange(search) || (search.period && search.period !== 'this-month'),
    search.statuses,
    search.createdBy?.length,
    search.issuerIds?.length,
    search.typeIds?.length,
    search.receiverIds?.length,
  ].filter(Boolean).length
  return { search, patch, reset, activeCount }
}
