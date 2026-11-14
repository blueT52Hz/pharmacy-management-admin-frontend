import type { EndOfDayReport } from '@/api/contract'

export const CASH_METHOD_LABELS: Record<string, string> = {
  CASH: 'Tiền mặt',
  BANK_TRANSFER: 'Chuyển khoản',
  CARD: 'Thẻ',
}
const ORDER = ['CASH', 'BANK_TRANSFER', 'CARD']

export interface MethodRow {
  method: string
  label: string
  /** Thu bán hàng. */
  received: number
  /** Hoàn cho khách trong ngày. */
  refunded: number
  /** Chi trả nhà cung cấp trong ngày. */
  supplierPaid: number
  /** Còn lại = thu − hoàn − chi NCC (với tiền mặt: tiền két thay đổi trong ngày). */
  remain: number
}

/**
 * Gộp thu/hoàn bán hàng (`byMethod`) với chi NCC (`supplier.paymentByMethod`) theo hình thức. Thứ tự: Tiền mặt,
 * Chuyển khoản, Thẻ, rồi hình thức lạ (BE thêm sau) theo tên.
 */
export function methodRows(r: EndOfDayReport): MethodRow[] {
  const methods = new Set([...r.byMethod.map((m) => m.method), ...r.supplier.paymentByMethod.map((m) => m.method)])
  const rank = (m: string) => (ORDER.includes(m) ? ORDER.indexOf(m) : ORDER.length)
  return [...methods]
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    .map((method) => {
      const sale = r.byMethod.find((m) => m.method === method)
      const received = sale?.received ?? 0
      const refunded = sale?.refunded ?? 0
      const supplierPaid = r.supplier.paymentByMethod.find((m) => m.method === method)?.amount ?? 0
      return {
        method,
        label: CASH_METHOD_LABELS[method] ?? method,
        received,
        refunded,
        supplierPaid,
        remain: (sale?.net ?? received - refunded) - supplierPaid,
      }
    })
}

export function sumRows(rows: MethodRow[]): Omit<MethodRow, 'method' | 'label'> {
  return rows.reduce(
    (a, r) => ({
      received: a.received + r.received,
      refunded: a.refunded + r.refunded,
      supplierPaid: a.supplierPaid + r.supplierPaid,
      remain: a.remain + r.remain,
    }),
    { received: 0, refunded: 0, supplierPaid: 0, remain: 0 }
  )
}

/** Ngày không có gì: không bán, không hoàn, không nhập, không chi. */
export function isEmptyDay(r: EndOfDayReport): boolean {
  return (
    r.sales.orderCount === 0 &&
    r.sales.grossAmount === 0 &&
    r.sales.refundAmount === 0 &&
    r.sales.cancelledCount === 0 &&
    r.supplier.receiptCount === 0 &&
    r.supplier.paymentCount === 0
  )
}

/** 'YYYY-MM-DD' ± n ngày (lịch, không lệch múi giờ). */
export function shiftDate(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const t = new Date(y, m - 1, d + days)
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
}
