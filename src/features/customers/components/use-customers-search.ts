import { getRouteApi } from '@tanstack/react-router'
import type { CustomerListParams } from '@/api/hooks/use-customers'
import { useCan } from '@/hooks/use-can'
import type { DocDateFilterValue } from '@/components/stock-doc/doc-date-filter-section'
import type { CustomerDateKey, CustomersSearch } from '../customers-search'

const route = getRouteApi('/_authenticated/customers/')

/** Tham số gọi /customers/list (trừ phân trang) — dùng chung cho bảng và Xuất file. Server tự đổi mốc nhanh ra khoảng ngày. */
export function customersParams(search: CustomersSearch): CustomerListParams {
  // page/pageSize do bảng tự thêm; undefined bị axios bỏ khỏi query.
  return { ...search, page: undefined, pageSize: undefined, q: search.q?.trim() || undefined, status: search.status ?? 'active' }
}

/** Đọc một khoảng ngày (Ngày tạo, Sinh nhật, …) theo dạng DocDateFilterSection cần. */
export const dateValueOf = (search: CustomersSearch, key: CustomerDateKey): DocDateFilterValue => ({
  period: search[key],
  from: search[`${key}From` as const],
  to: search[`${key}To` as const],
})

const dateActive = (search: CustomersSearch, key: CustomerDateKey) =>
  Boolean(search[key] || search[`${key}From` as const] || search[`${key}To` as const])

/** Đọc/ghi bộ lọc trên URL; đổi lọc đưa về trang 1. */
export function useCustomersSearch() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const canSeeDebt = useCan('customer_debt:view')
  const patch = (next: Partial<CustomersSearch>) =>
    navigate({ search: (prev: CustomersSearch) => ({ ...prev, ...next, page: undefined }), replace: true })
  /** Ghi một khoảng ngày từ DocDateFilterSection về đúng 3 tham số của nó. */
  const patchDate = (key: CustomerDateKey, v: DocDateFilterValue) =>
    patch({ [key]: v.period, [`${key}From`]: v.from, [`${key}To`]: v.to } as Partial<CustomersSearch>)
  // Bỏ lọc giữ pageSize + sắp xếp + ô tìm (ô tìm nằm ở toolbar, không phải cột lọc).
  const reset = () =>
    navigate({
      search: (prev: CustomersSearch) => ({ pageSize: prev.pageSize, sort: prev.sort, q: prev.q }),
      replace: true,
    })
  const activeCount = [
    search.groupId,
    search.createdBy,
    search.type,
    search.gender,
    search.province,
    search.status,
    dateActive(search, 'created'),
    dateActive(search, 'birthday'),
    dateActive(search, 'lastTx'),
    // Tổng bán: Giá trị và Thời gian tính chung một thẻ lọc.
    search.salesMin !== undefined || search.salesMax !== undefined || dateActive(search, 'sales'),
    // Lọc nợ trên URL chỉ tính khi có quyền xem nợ (server bỏ qua với người không có quyền).
    canSeeDebt && (search.debtMin !== undefined || search.debtMax !== undefined),
  ].filter(Boolean).length
  return { search, patch, patchDate, reset, activeCount }
}
