import { getRouteApi } from '@tanstack/react-router'
import { isRealDomain } from '@/api/real-domains'
import type { GoodsReceiptsParams } from '@/api/hooks/use-goods-receipts'
import { datePresetRange } from '@/lib/date-presets'
import { isCustomDateRange } from '@/components/stock-doc/doc-date-filter-section'
import { DEFAULT_GR_STATUSES, type GoodsReceiptsSearch } from '../goods-receipts-search'

const route = getRouteApi('/_authenticated/goods-receipts/')

// Chế độ BE lọc được đúng một trạng thái (R9) → mặc định không lọc (thấy cả phiếu huỷ) thay vì 2 trạng thái.
export const statusesOf = (s: GoodsReceiptsSearch) => s.statuses ?? (isRealDomain('goods-receipt') ? [] : DEFAULT_GR_STATUSES)
const t = (v?: string) => v?.trim() || undefined

/** Tham số gọi /goods-receipts (trừ phân trang) — dùng chung cho bảng và Xuất file. */
export function goodsReceiptsParams(search: GoodsReceiptsSearch, branchId: string | null): GoodsReceiptsParams {
  const range = isCustomDateRange(search) ? { from: search.from, to: search.to } : datePresetRange(search.period ?? 'this-month')
  return {
    branchId,
    code: t(search.code),
    ...range,
    statuses: statusesOf(search),
    createdBy: search.createdBy,
    receiverIds: search.receiverIds,
    invoiceNo: t(search.invoiceNo),
    expenseTypeIds: search.expenseTypeIds,
    productQ: t(search.productQ),
    supplierQ: t(search.supplierQ),
    lotQ: t(search.lotQ),
    noteQ: t(search.noteQ),
    itemNoteQ: t(search.itemNoteQ),
    sort: search.sort,
  }
}

/** Đọc/ghi bộ lọc trên URL; đổi lọc về trang 1 và đóng panel mở sẵn. */
export function useGoodsReceiptsSearch() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const patch = (next: Partial<GoodsReceiptsSearch>) =>
    navigate({ search: (prev: GoodsReceiptsSearch) => ({ ...prev, ...next, page: undefined, expand: undefined }), replace: true })
  // Bỏ lọc giữ pageSize + sắp xếp.
  const reset = () =>
    navigate({ search: (prev: GoodsReceiptsSearch) => ({ pageSize: prev.pageSize, sort: prev.sort }), replace: true })
  const activeCount = [
    isCustomDateRange(search) || (search.period && search.period !== 'this-month'),
    search.statuses,
    search.createdBy?.length,
    search.receiverIds?.length,
    search.invoiceNo,
    search.expenseTypeIds?.length,
    search.productQ,
    search.supplierQ,
    search.lotQ,
    search.noteQ,
    search.itemNoteQ,
  ].filter(Boolean).length
  return { search, patch, reset, activeCount }
}
