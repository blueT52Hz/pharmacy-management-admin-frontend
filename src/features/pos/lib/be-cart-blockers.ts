import { normalizeVnPhone } from '@/api/adapters/be-order-payload'
import type { Customer } from '@/api/contract'
import type { CartLine } from '@/stores/cart-store'

const MAX_LINES = 100

/**
 * Lý do chặn "Hoàn tất" riêng chế độ BE (mỗi câu một lý do để người bán biết vì sao nút mờ):
 * R14 số lượng không nguyên / > 100 dòng; R12 SĐT khách sai định dạng; thiếu quyền thu tiền.
 */
export function beCartBlockers({
  lines,
  customer,
  canPay,
}: {
  lines: CartLine[]
  customer?: Customer
  canPay: boolean
}): string[] {
  const out: string[] = []
  if (lines.some((l) => !Number.isInteger(l.qty))) out.push('BE chỉ nhận số lượng nguyên')
  if (lines.length > MAX_LINES) out.push(`BE chỉ nhận tối đa ${MAX_LINES} dòng hàng/đơn`)
  const phone = customer?.phone?.trim()
  if (phone && !normalizeVnPhone(phone)) {
    out.push('SĐT khách không hợp lệ - sửa hồ sơ khách hoặc bỏ chọn')
  }
  if (!canPay) out.push('Tài khoản không có quyền thu tiền')
  return out
}
