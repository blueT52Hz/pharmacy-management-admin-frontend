import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { useDrugCatalog } from '@/hooks/use-drug-catalog'
import { useBranchStore } from '@/stores/branch-store'
import { useCartStore } from '@/stores/cart-store'
import { beCartBlockers } from './be-cart-blockers'
import { computeCartSubtotal, lineBlockedByBook } from './cart-subtotal'
import { useCartAllocation } from './use-cart-allocation'
import { useCartCompliance } from './use-cart-compliance'
import { useInteractionGate } from './use-interaction-gate'
import { useSelectedPaymentAccount } from './use-selected-payment-account'
import { useSelectedPriceBook } from './use-selected-price-book'

/**
 * Mọi thứ màn bán hàng tính MỘT lần cho hoá đơn đang mở: tiền, lô FEFO, tương tác,
 * tuân thủ kê đơn và danh sách lý do chặn thanh toán. Cột giỏ và cột thanh toán
 * dùng chung kết quả này (gọi hai lần sẽ gửi hai request xem trước lô).
 */
export function usePosSale() {
  const beMode = isRealDomain('sales-order')
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const canSell = useCan('order:create')
  const canPay = useCan('order:pay')
  const lines = useCartStore((s) => s.lines)
  const paymentMethod = useCartStore((s) => s.paymentMethod)
  const discountVnd = useCartStore((s) => s.discount)
  const discountPct = useCartStore((s) => s.discountPct)
  const customerPaid = useCartStore((s) => s.customerPaid)
  const payments = useCartStore((s) => s.payments)
  const prescription = useCartStore((s) => s.prescription)
  const { drugById, units } = useDrugCatalog()
  const book = useSelectedPriceBook()
  const compliance = useCartCompliance()
  const allocation = useCartAllocation(branchId, canSell)
  const gate = useInteractionGate(lines)
  const transfer = useSelectedPaymentAccount()
  const isTransfer = beMode && !payments && paymentMethod === 'transfer'

  const subtotal = computeCartSubtotal(lines, drugById, book)
  // Giảm theo %: tính lại mỗi khi tổng tiền hàng đổi (giống KiotViet).
  // BE: bán tại quầy không còn giảm giá tự do (lỗi bảo mật #6) → luôn 0, kể cả giá trị còn sót trong giỏ.
  const discount = beMode ? 0 : discountPct !== undefined ? Math.round((subtotal * discountPct) / 100) : discountVnd
  const total = Math.max(0, subtotal - discount)
  // Chuyển khoản (BE): mã QR ghi đúng tổng đơn, không nhập "Khách thanh toán".
  const paid = payments ? payments.reduce((t, p) => t + p.amount, 0) : isTransfer ? total : (customerPaid ?? total)
  const totalQty = lines.reduce((sum, l) => sum + l.qty, 0)

  // Mỗi lý do chặn là một câu để người bán biết VÌ SAO chưa thanh toán được.
  const blockers: string[] = []
  if (lines.length === 0) blockers.push('Giỏ hàng trống')
  else {
    // BE: R12/R14/quyền thu; xem trước FEFO là `POST /order/preview-allocation` (BE vẫn kiểm lại khi lập đơn).
    if (beMode) blockers.push(...beCartBlockers({ lines, customer: compliance.customer, canPay }))
    if (allocation.error) blockers.push(allocation.error)
    else if (!allocation.isReady) blockers.push('Đang kiểm tra tồn kho...')
    else if (allocation.previews?.some((p) => p.shortfall > 0)) {
      blockers.push('Có thuốc không đủ tồn - giảm số lượng hoặc xoá dòng đó')
    }
  }
  if (discount > subtotal) blockers.push('Giảm giá lớn hơn tổng tiền hàng')
  if (book && lines.some((l) => lineBlockedByBook(drugById.get(l.drugId), l, book))) {
    blockers.push(`Có hàng không có trong bảng giá "${book.name}" - xoá dòng đó hoặc đổi bảng giá`)
  }
  if (compliance.controlledDrugs.length > 0) {
    if (!compliance.customer) blockers.push('Thuốc kiểm soát: bắt buộc chọn khách hàng')
    else if (!compliance.customerHasPhone) {
      blockers.push('Thuốc kiểm soát: khách hàng phải có số điện thoại')
    }
  }
  if (lines.length > 0 && gate.blocker) blockers.push(gate.blocker)
  // Chế độ BE: thông tin đơn thuốc hoàn toàn tuỳ chọn (PHA-51).
  if (!beMode && lines.length > 0 && prescription && !prescription.doctorName.trim()) {
    blockers.push('Bán thuốc theo đơn: nhập tên bác sĩ kê đơn')
  }
  if (lines.length > 0 && beMode) {
    if (isTransfer && total > 0 && !transfer.selected) {
      blockers.push(
        transfer.isLoading
          ? 'Đang tải tài khoản nhận tiền...'
          : transfer.isError
            ? 'Không tải được tài khoản nhận tiền - thử lại'
            : 'Chưa có tài khoản nhận tiền - cấu hình ở Cài đặt > Thanh toán'
      )
    }
    // BE tự tính giá theo bảng giá, chỉ thu đủ một lần bằng một hình thức.
    if (lines.some((l) => l.salePrice !== undefined)) {
      blockers.push('BE chưa hỗ trợ sửa giá trên dòng - bỏ giá đã sửa để bán theo bảng giá')
    }
    if (payments) blockers.push('BE chỉ nhận một hình thức thanh toán cho mỗi hoá đơn')
    else if (paymentMethod === 'wallet') blockers.push('BE chưa hỗ trợ thanh toán bằng Ví')
    if (paid < total) blockers.push('BE chưa hỗ trợ ghi nợ - khách phải thanh toán đủ')
  } else if (lines.length > 0 && paid < total && !compliance.customer) {
    // Khách đưa thiếu → phần còn lại ghi nợ, nhưng chỉ ghi nợ được khi có khách (như KiotViet).
    blockers.push('Khách lẻ phải thanh toán đủ - chọn khách hàng để ghi nợ')
  }

  return {
    beMode,
    canSell,
    lines,
    drugById,
    units,
    book,
    compliance,
    allocation,
    gate,
    subtotal,
    discount,
    discountPct,
    payments,
    total,
    paid,
    change: Math.max(0, paid - total),
    /** Phần tính vào công nợ khách. */
    debt: Math.max(0, total - paid),
    totalQty,
    blockers,
    /** Có thuốc kê đơn/kiểm soát → cần hộp xác nhận trước khi trừ kho. */
    needsConfirm: compliance.rxDrugs.length > 0 || compliance.controlledDrugs.length > 0,
  }
}

export type PosSale = ReturnType<typeof usePosSale>
