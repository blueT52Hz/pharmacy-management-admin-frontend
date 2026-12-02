import { useQuery, type QueryClient } from '@tanstack/react-query'
import type { Customer } from '@/api/contract'

/**
 * Chế độ BE: không có API "mọi khách" (pool lớn, hiển thị theo chi nhánh), nên các màn tra khách theo id
 * (POS lấy SĐT/tên khách đã chọn để lập đơn, kiểm thuốc kiểm soát) đọc từ danh sách khách mà phiên này đã CHỌN hoặc
 * TẠO ở ô tìm khách. Khoá nằm NGOÀI tiền tố ['customers'] để mutation KH không xoá cache này.
 */
const PICKED_KEY = ['customers-picked']
const MAX_PICKED = 50

/**
 * Khách đã chọn. `lookedUpUnlinked` = chọn qua tra cứu trọn SĐT và CHƯA liên kết chi nhánh: chỉ khi đó mới gửi
 * `lookupPhone` cho BE khi xem bệnh sử (khách đã liên kết thì BE tra bằng id, không cần SĐT trên URL).
 */
export type PickedCustomer = Customer & { lookedUpUnlinked?: boolean }

export function usePickedCustomers() {
  return useQuery<PickedCustomer[]>({
    queryKey: PICKED_KEY,
    queryFn: async () => [],
    // enabled:false: invalidateQueries() toàn cục (vd catalog-bridge-banner) không refetch, nên cache không bị xoá về [].
    enabled: false,
    initialData: [],
    staleTime: Infinity,
    gcTime: Infinity,
  })
}

/** Ghi nhớ khách vừa chọn / tạo (mới nhất trước, không trùng id). `unlinked`: khách tra theo SĐT, chưa liên kết chi nhánh. */
export function rememberPickedCustomer(qc: QueryClient, customer: Customer, unlinked = false): void {
  const entry: PickedCustomer = unlinked ? { ...customer, lookedUpUnlinked: true } : customer
  qc.setQueryData<PickedCustomer[]>(PICKED_KEY, (prev = []) =>
    [entry, ...prev.filter((c) => c.id !== customer.id)].slice(0, MAX_PICKED)
  )
}
