import { useCustomers } from '@/api/hooks/use-customers'
import { isRealDomain } from '@/api/real-domains'
import { useCartStore } from '@/stores/cart-store'

/**
 * Khách đang chọn ở POS + SĐT dùng để "tra cứu tại quầy" khi xem bệnh sử (BE chỉ cho khách chưa liên kết chi nhánh
 * khi gõ đúng trọn SĐT; khách đã ở chi nhánh thì BE bỏ qua giá trị này). SĐT bị che/sai dạng thì không gửi
 * (xem `toLookupPhoneParam`).
 */
export function usePosHealthContext() {
  const customerId = useCartStore((s) => s.customerId)
  // Bản BE: mảng khách đã chọn/tạo trong phiên (không gọi mạng khi không có từ khoá).
  const { data: customers } = useCustomers()
  const customer = customers?.find((c) => c.id === customerId)
  return { customerId, customer, lookupPhone: customer?.phone }
}

/**
 * "Mua cho" theo dòng cần đơn đi qua BE; khai bệnh sử trong đơn cần thêm khách BE (id khách thật).
 * Bản mock không có cả hai nên ẩn.
 */
export const forWhomSupported = () => isRealDomain('sales-order')
export const healthDraftsSupported = () => isRealDomain('sales-order') && isRealDomain('customer')
