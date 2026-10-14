import { getRouteApi } from '@tanstack/react-router'
import type { SupplierListParams } from '@/api/hooks/use-suppliers'
import { useCan } from '@/hooks/use-can'
import { datePresetRange } from '@/lib/date-presets'
import { isCustomDateRange } from '@/components/stock-doc/doc-date-filter-section'
import type { SuppliersSearch } from '../suppliers-search'

const route = getRouteApi('/_authenticated/suppliers/')

/** Tham số gọi /suppliers/list (trừ phân trang) — dùng chung cho bảng và Xuất file. */
export function suppliersParams(search: SuppliersSearch): SupplierListParams {
  const range = isCustomDateRange(search)
    ? { from: search.from, to: search.to }
    : search.period
      ? datePresetRange(search.period)
      : {}
  return {
    q: search.q?.trim() || undefined,
    note: search.note?.trim() || undefined,
    groupId: search.groupId,
    status: search.status ?? 'active',
    purchaseMin: search.purchaseMin,
    purchaseMax: search.purchaseMax,
    debtMin: search.debtMin,
    debtMax: search.debtMax,
    ...range,
    sort: search.sort,
  }
}

/** Đọc/ghi bộ lọc trên URL; đổi lọc đưa về trang 1. */
export function useSuppliersSearch() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const canSeeDebt = useCan('supplier_debt:view')
  const patch = (next: Partial<SuppliersSearch>) =>
    navigate({ search: (prev: SuppliersSearch) => ({ ...prev, ...next, page: undefined }), replace: true })
  // Bỏ lọc giữ pageSize + sắp xếp + ô tìm (ô tìm nằm ở toolbar, không phải cột lọc).
  const reset = () =>
    navigate({
      search: (prev: SuppliersSearch) => ({ pageSize: prev.pageSize, sort: prev.sort, q: prev.q, note: prev.note }),
      replace: true,
    })
  const activeCount = [
    search.groupId,
    search.status,
    search.purchaseMin !== undefined,
    search.purchaseMax !== undefined,
    // Lọc nợ trên URL chỉ tính khi có quyền xem nợ (server bỏ qua với người không có quyền).
    canSeeDebt && search.debtMin !== undefined,
    canSeeDebt && search.debtMax !== undefined,
    isCustomDateRange(search) || search.period,
  ].filter(Boolean).length
  return { search, patch, reset, activeCount }
}
