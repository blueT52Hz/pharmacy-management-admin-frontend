import { useQuery } from '@tanstack/react-query'
import type { Customer } from '@/api/contract'
import { normalizeVnPhone } from '@/api/adapters/be-order-payload'
import { beLookupCustomer, beSearchCustomers } from '@/api/customers-be-api'
import { isRealDomain } from '@/api/real-domains'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { containsVi } from '@/lib/text'
import { useCustomers } from './use-customers'

/** Số điện thoại đủ 10 số (0xxxxxxxxx) sau khi chuẩn hoá - ngưỡng để tra thêm toàn chuỗi. */
const completePhoneOf = (text: string): string | null => {
  const phone = normalizeVnPhone(text)
  return phone && phone.length === 10 ? phone : null
}

/**
 * Gợi ý khách cho ô "Tìm khách hàng" ở POS.
 * - Mock: lọc client trên mảng KH (mã/tên/SĐT, không cần dấu).
 * - BE: `GET /customer/search?q=` (khách của chi nhánh làm việc), chỉ gọi khi đã gõ; khi chuỗi gõ là SĐT đủ 10 số
 *   thì gọi thêm `GET /customer/lookup?phone=` để thấy cả khách CHƯA liên kết chi nhánh (`linkedToBranch: false`,
 *   chỉ có id/mã/tên/SĐT/trạng thái). Chọn khách đó được: đơn POS sẽ tự liên kết họ với chi nhánh.
 */
export function useCustomerPicker(text: string): { matches: Customer[]; unlinkedIds: Set<string> } {
  const real = isRealDomain('customer')
  const q = useDebouncedValue(text.trim(), 250)
  // Mock: toàn bộ KH. Bản BE: useCustomers() chỉ trả cache khách đã chọn, không gọi mạng - không dùng ở đây.
  const { data: all } = useCustomers()
  const search = useQuery({
    queryKey: ['customers', 'pos-search', q],
    enabled: real && q !== '',
    queryFn: () => beSearchCustomers(q),
  })
  const phone = real ? completePhoneOf(q) : null
  const lookup = useQuery({
    queryKey: ['customers', 'lookup', phone],
    enabled: phone !== null,
    queryFn: () => beLookupCustomer(phone as string),
  })

  if (!real) {
    const term = text.trim()
    const matches = (all ?? []).filter((c) => c.isActive && (!term || containsVi([c.code, c.name, c.phone].join(' '), term)))
    return { matches: matches.slice(0, 10), unlinkedIds: new Set() }
  }
  // Chưa gõ gì (hoặc debounce chưa tới) thì chưa gợi ý.
  if (q === '') return { matches: [], unlinkedIds: new Set() }
  const looked = lookup.data?.customer
  const unlinked = looked && !lookup.data?.linkedToBranch ? looked : undefined
  const list = (search.data ?? []).filter((c) => c.isActive)
  // Khách tra theo SĐT lên đầu (không trùng với kết quả tìm).
  const head = looked && looked.isActive && !list.some((c) => c.id === looked.id) ? [looked] : []
  return { matches: [...head, ...list].slice(0, 10), unlinkedIds: new Set(unlinked ? [unlinked.id] : []) }
}
