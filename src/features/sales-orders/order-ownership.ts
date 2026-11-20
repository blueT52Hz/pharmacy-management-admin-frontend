import type { SalesOrderDetail } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { useCan, useSession } from '@/hooks/use-can'

/**
 * BE 20/11: sửa / thu / huỷ đơn chờ của NHÂN VIÊN KHÁC cần `order:handle-others` (ADMIN, Quản lý); thiếu → 403 (1500).
 * Đơn của chính mình (người lập = `createdBy`) thì luôn được. Mock: không có luật này.
 */
export function canHandleOrder(
  order: Pick<SalesOrderDetail, 'createdBy'>,
  userId: string | undefined,
  canHandleOthers: boolean
): boolean {
  return canHandleOthers || (!!userId && order.createdBy === userId)
}

/** Tài khoản hệ thống của BE (job tự huỷ đơn quá hạn). */
export const SYSTEM_ACTOR_ID = '00000000-0000-0000-0000-000000000000'

/** Người lập khác người thao tác → "thu hộ / huỷ hộ". Hệ thống tự huỷ không tính là làm hộ. */
export const isOnBehalf = (order: Pick<SalesOrderDetail, 'createdBy'>, actorId: string | undefined) =>
  !!actorId && actorId !== SYSTEM_ACTOR_ID && actorId !== order.createdBy

/** Hàm kiểm tra theo người đang đăng nhập. */
export function useCanHandleOrder() {
  const session = useSession()
  const canHandleOthers = useCan('order:handle-others')
  const be = isRealDomain('sales-order')
  return (order: Pick<SalesOrderDetail, 'createdBy'>) => !be || canHandleOrder(order, session?.user.id, canHandleOthers)
}
