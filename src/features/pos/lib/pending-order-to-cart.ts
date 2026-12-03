import type { SalesOrderDetail } from '@/api/contract'
import type { BePendingOrder, CartData, CartLine } from '@/stores/cart-store'
import { prescriptionKey } from './prescription-key'

/**
 * Đơn chờ thu (PENDING) → dữ liệu một tab giỏ để sửa tiếp rồi thu ("Mở vào giỏ"). Hàm thuần để test.
 * - Dòng: thuốc + đơn vị + SL (BE tự tính giá theo bảng giá của đơn, không nhận giá sửa tay).
 * - `bePending.snap.lines` là mảng riêng (≠ `lines` của giỏ) → lần THANH TOÁN đầu luôn thay dòng đơn cũ
 *   (`PUT /order/:id/items`, giữ mã đơn) thay vì thu ngay theo dòng cũ — giỏ vừa nạp có thể đã bị sửa.
 * - Khách / ghi chú / bảng giá giữ như đơn: đổi các trường này BE không sửa được → huỷ đơn cũ, lập đơn mới (R7).
 * `customerId`: khách mock khớp SĐT của đơn (không có → khách lẻ trên giỏ, đơn BE vẫn giữ khách cũ).
 */
export function pendingOrderToCart(
  order: SalesOrderDetail,
  customerId: string | undefined
): { cart: Partial<CartData> & { lines: CartLine[] }; priceBookId: string | undefined } {
  const lines: CartLine[] = order.lines.map((l) => ({ drugId: l.drugId, unitId: l.unitId, qty: l.qty, forWhom: l.forWhom }))
  const hasPrescription = [
    order.prescriptionCode,
    order.prescriberName,
    order.prescribedAt,
    order.prescriptionFacility,
    order.prescriptionDiagnosis,
  ].some(Boolean)
  const prescription = hasPrescription
    ? {
        code: order.prescriptionCode,
        doctorName: order.prescriberName ?? '',
        prescribedAt: order.prescribedAt,
        facility: order.prescriptionFacility,
        diagnosis: order.prescriptionDiagnosis,
      }
    : undefined
  const bePending: BePendingOrder = {
    id: order.id,
    code: order.code,
    snap: {
      branchId: order.branchId,
      lines: [],
      customerId,
      note: order.note,
      rx: prescriptionKey(prescription),
      discount: 0,
      priceBookId: order.priceBookId,
    },
  }
  return {
    cart: { lines, customerId, note: order.note, prescription, discount: 0, discountPct: undefined, bePending },
    priceBookId: order.priceBookId,
  }
}
