import { toVnd, type AmountValueType } from './goods-receipt-amounts'

/**
 * Tiền phiếu trả hàng nhập (KiotViet): dùng chung mock server và editor. Làm tròn tới đồng.
 * NCC cần trả = Tổng tiền hàng − Giảm giá (kẹp ≤ tổng) + Chi phí nhập hoàn lại.
 * supplierPaid trả nguyên số người dùng nhập — caller tự chặn khi > totalAmount.
 */
export function purchaseReturnAmounts(input: {
  lines: { qty: number; returnPrice: number }[]
  discountType: AmountValueType
  discountValue: number
  refundExpenses: { amount: number }[]
  supplierPaid: number
}) {
  const goodsAmount = input.lines.reduce((s, l) => s + Math.round(l.qty * l.returnPrice), 0)
  const discount = Math.min(toVnd(input.discountType, input.discountValue, goodsAmount), goodsAmount)
  const refundExpense = input.refundExpenses.reduce((s, e) => s + Math.max(0, Math.round(e.amount)), 0)
  const totalAmount = goodsAmount - discount + refundExpense
  const supplierPaid = Math.max(0, Math.round(input.supplierPaid))
  return { goodsAmount, discount, refundExpense, totalAmount, supplierPaid, debtAmount: totalAmount - supplierPaid }
}

/** Mặc định "Chi trên phiếu trả": theo tỷ lệ tiền hàng trả / tiền hàng phiếu gốc, không vượt "Đã tính khi nhập". */
export function proRataRefund(receivedAmount: number, returnGoods: number, receiptGoods: number): number {
  if (receiptGoods <= 0) return 0
  return Math.min(receivedAmount, Math.round((receivedAmount * returnGoods) / receiptGoods))
}
