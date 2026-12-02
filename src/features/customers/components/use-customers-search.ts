import { getRouteApi } from '@tanstack/react-router'
import type { CustomerListParams } from '@/api/hooks/use-customers'
import { isRealDomain } from '@/api/real-domains'
import type { DocDateFilterValue } from '@/components/stock-doc/doc-date-filter-section'
import type { CustomerDateKey, CustomersSearch } from '../customers-search'

const route = getRouteApi('/_authenticated/customers/')

/**
 * Tham số gọi danh sách KH (trừ phân trang) - dùng chung cho bảng và Xuất file. Mock tự đổi mốc nhanh ra khoảng ngày;
 * bản BE đổi ở customers-be-api.ts. `branchId` trống = chi nhánh đang làm việc, 'all' = toàn chuỗi.
 */
export function customersParams(search: CustomersSearch): CustomerListParams {
  // page/pageSize do bảng tự thêm; undefined bị axios bỏ khỏi query.
  return {
    ...search,
    page: undefined,
    pageSize: undefined,
    q: search.q?.trim() || undefined,
    status: search.status ?? 'active',
  }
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
  // Bản BE không lọc theo loại/giới tính/sinh nhật/giao dịch cuối/tổng bán/khu vực nên không đếm các bộ lọc đó.
  const mockOnly = !isRealDomain('customer')
  const patch = (next: Partial<CustomersSearch>) =>
    navigate({ search: (prev: CustomersSearch) => ({ ...prev, ...next, page: undefined }), replace: true })
  /** Ghi một khoảng ngày từ DocDateFilterSection về đúng 3 tham số của nó. */
  const patchDate = (key: CustomerDateKey, v: DocDateFilterValue) =>
    patch({ [key]: v.period, [`${key}From`]: v.from, [`${key}To`]: v.to } as Partial<CustomersSearch>)
  // Bỏ lọc giữ pageSize + sắp xếp + ô tìm (ô tìm nằm ở toolbar, không phải cột lọc); Chi nhánh về chi nhánh đang làm việc.
  const reset = () =>
    navigate({
      search: (prev: CustomersSearch) => ({ pageSize: prev.pageSize, sort: prev.sort, q: prev.q }),
      replace: true,
    })
  const activeCount = [
    // Chi nhánh khác mặc định (chi nhánh đang làm việc).
    search.branchId,
    search.groupId,
    search.createdBy,
    search.status,
    dateActive(search, 'created'),
    mockOnly && search.type,
    mockOnly && search.gender,
    mockOnly && search.province,
    mockOnly && dateActive(search, 'birthday'),
    mockOnly && dateActive(search, 'lastTx'),
    // Tổng bán: Giá trị và Thời gian tính chung một thẻ lọc.
    mockOnly && (search.salesMin !== undefined || search.salesMax !== undefined || dateActive(search, 'sales')),
  ].filter(Boolean).length
  return { search, patch, patchDate, reset, activeCount, mockOnly }
}
