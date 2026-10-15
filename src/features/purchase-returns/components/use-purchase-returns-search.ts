import { getRouteApi } from '@tanstack/react-router'
import type { PurchaseReturnsParams } from '@/api/hooks/use-purchase-returns'
import { datePresetRange } from '@/lib/date-presets'
import { isCustomDateRange } from '@/components/stock-doc/doc-date-filter-section'
import { DEFAULT_PR_STATUSES, type PurchaseReturnsSearch } from '../purchase-returns-search'

const route = getRouteApi('/_authenticated/purchase-returns/')

export const statusesOf = (s: PurchaseReturnsSearch) => s.statuses ?? DEFAULT_PR_STATUSES
const t = (v?: string) => v?.trim() || undefined

/** Tham số gọi /purchase-returns (trừ phân trang) — dùng chung cho bảng và Xuất file. */
export function purchaseReturnsParams(search: PurchaseReturnsSearch, branchId: string | null): PurchaseReturnsParams {
  const range = isCustomDateRange(search) ? { from: search.from, to: search.to } : datePresetRange(search.period ?? 'this-month')
  return {
    branchId,
    code: t(search.code),
    ...range,
    statuses: statusesOf(search),
    createdBy: search.createdBy,
    returnerIds: search.returnerIds,
    expenseTypeIds: search.expenseTypeIds,
    productQ: t(search.productQ),
    supplierQ: t(search.supplierQ),
    receiptQ: t(search.receiptQ),
    noteQ: t(search.noteQ),
    sort: search.sort,
  }
}

/** Đọc/ghi bộ lọc trên URL; đổi lọc về trang 1 và đóng panel mở sẵn. */
export function usePurchaseReturnsSearch() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const patch = (next: Partial<PurchaseReturnsSearch>) =>
    navigate({ search: (prev: PurchaseReturnsSearch) => ({ ...prev, ...next, page: undefined, expand: undefined }), replace: true })
  // Bỏ lọc giữ pageSize + sắp xếp.
  const reset = () =>
    navigate({ search: (prev: PurchaseReturnsSearch) => ({ pageSize: prev.pageSize, sort: prev.sort }), replace: true })
  const activeCount = [
    isCustomDateRange(search) || (search.period && search.period !== 'this-month'),
    search.statuses,
    search.createdBy?.length,
    search.returnerIds?.length,
    search.expenseTypeIds?.length,
    search.productQ,
    search.supplierQ,
    search.receiptQ,
    search.noteQ,
  ].filter(Boolean).length
  return { search, patch, reset, activeCount }
}
