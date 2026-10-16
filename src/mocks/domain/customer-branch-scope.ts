import type { Customer, Session } from '@/api/contract'
import { canAccessBranch } from '@/lib/authz'
import { store } from '@/mocks/store'

/**
 * "Quản lý khách hàng theo chi nhánh" (Thiết lập → Khách hàng).
 * KH luôn mang branchId (chi nhánh tạo); thiết lập chỉ quyết định có lọc theo nó hay không.
 */
export const customerByBranchOn = (): boolean => store.settings.customerByBranch

/** Tắt → ai cũng thấy mọi KH; bật → chỉ KH thuộc chi nhánh user truy cập được. */
export const customerVisibleTo = (session: Session, c: Customer): boolean =>
  !customerByBranchOn() || canAccessBranch(session, c.branchId)

/** KH theo :id mà user được thấy — ngoài phạm vi coi như không tồn tại (404). */
export const findVisibleCustomer = (session: Session, id: unknown): Customer | undefined => {
  const c = store.customers.find((x) => x.id === id)
  return c && customerVisibleTo(session, c) ? c : undefined
}

/** Bật thiết lập và KH thuộc chi nhánh khác chi nhánh của hoá đơn → trả KH đó; còn lại null. */
export function customerBranchMismatch(customerId: string | undefined, branchId: string): Customer | null {
  if (!customerId || !customerByBranchOn()) return null
  const c = store.customers.find((x) => x.id === customerId)
  return c && c.branchId !== branchId ? c : null
}
