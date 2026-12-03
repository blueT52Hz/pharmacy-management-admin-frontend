import { useActivePaymentAccounts } from '@/api/hooks/use-payment-accounts'
import { isRealDomain } from '@/api/real-domains'
import { useCartStore } from '@/stores/cart-store'

/**
 * Chỉ chế độ BE + hoá đơn đang chọn chuyển khoản: tài khoản nhận tiền đang bật và tài khoản được chọn
 * (chọn tay > mặc định > đầu danh sách). Tài khoản đã bị tắt/xoá thì tự rơi về mặc định.
 */
export function useSelectedPaymentAccount() {
  const needed = useCartStore((s) => s.paymentMethod === 'transfer') && isRealDomain('sales-order')
  const chosenId = useCartStore((s) => s.paymentAccountId)
  const query = useActivePaymentAccounts(needed)
  const accounts = query.data ?? []
  const selected = accounts.find((a) => a.id === chosenId) ?? accounts.find((a) => a.isDefault) ?? accounts[0]
  return { accounts, selected, isLoading: query.isLoading, isError: query.isError, refetch: query.refetch }
}
