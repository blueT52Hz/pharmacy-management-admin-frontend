import { useQuery, type QueryClient } from '@tanstack/react-query'
import type { Customer } from '@/api/contract'

/**
 * Chế độ BE: không có API "mọi khách" (pool lớn, hiển thị theo chi nhánh), nên các màn tra khách theo id
 * (POS lấy SĐT/tên khách đã chọn để lập đơn, kiểm thuốc kiểm soát) đọc từ danh sách khách mà phiên này đã CHỌN hoặc
 * TẠO ở ô tìm khách. Khoá nằm NGOÀI tiền tố ['customers'] để mutation KH không xoá cache này.
 */
const PICKED_KEY = ['customers-picked']
const MAX_PICKED = 50

export function usePickedCustomers() {
  return useQuery<Customer[]>({
    queryKey: PICKED_KEY,
    queryFn: async () => [],
    // enabled:false: invalidateQueries() toàn cục (vd catalog-bridge-banner) không refetch, nên cache không bị xoá về [].
    enabled: false,
    initialData: [],
    staleTime: Infinity,
    gcTime: Infinity,
  })
}

/** Ghi nhớ khách vừa chọn / tạo (mới nhất trước, không trùng id). */
export function rememberPickedCustomer(qc: QueryClient, customer: Customer): void {
  qc.setQueryData<Customer[]>(PICKED_KEY, (prev = []) =>
    [customer, ...prev.filter((c) => c.id !== customer.id)].slice(0, MAX_PICKED)
  )
}
