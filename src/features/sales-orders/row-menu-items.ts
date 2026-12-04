import type { SalesOrderStatus } from '@/api/contract'
import type { VoidAccess } from './void-eligibility'

/** Mục nào của dropdown "..." đang hiển thị (không tính "Xem chi tiết", đã ra nút Eye riêng). */
export function rowMenuItems(input: {
  status: SalesOrderStatus
  canSell: boolean
  canCancel: boolean
  mine: boolean
  voidState: VoidAccess
}) {
  const complete = input.canSell && input.mine && input.status === 'draft'
  const cancel = input.canCancel && input.mine && input.status === 'draft'
  const voidItem = input.voidState !== 'hidden' && input.status === 'completed'
  return { complete, cancel, voidItem, any: complete || cancel || voidItem }
}
