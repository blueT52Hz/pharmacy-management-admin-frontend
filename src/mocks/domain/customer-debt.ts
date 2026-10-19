import type { CustomerDebtLedgerItem, SalesOrder } from '@/api/contract'
import { store } from '@/mocks/store'

/** Phần hoá đơn ghi nợ: tổng − khách đã trả. Hoá đơn cũ không có paidAmount = trả đủ. */
export const orderDebt = (o: SalesOrder) => Math.max(0, o.total - (o.paidAmount ?? o.total))

/**
 * Nợ hiện tại của từng KH = tổng phần ghi nợ của hoá đơn đã hoàn tất (POS cho
 * khách trả thiếu). Nợ là của khách, không chia theo chi nhánh — giống KiotViet.
 */
export function customerDebtMap(): Map<string, number> {
  const debts = new Map<string, number>()
  for (const o of store.salesOrders) {
    if (!o.customerId || o.status !== 'completed') continue
    const d = orderDebt(o)
    if (d > 0) debts.set(o.customerId, (debts.get(o.customerId) ?? 0) + d)
  }
  return debts
}

/** Sổ nợ tab "Nợ cần thu từ khách": mới nhất trước, kèm số dư sau từng dòng. */
export function customerDebtLedger(customerId: string): CustomerDebtLedgerItem[] {
  const orders = store.salesOrders
    .filter((o) => o.customerId === customerId && o.status !== 'draft' && orderDebt(o) > 0)
    .sort((a, b) => a.soldAt.localeCompare(b.soldAt))
  let balance = 0
  const rows = orders.map((o): CustomerDebtLedgerItem => {
    const cancelled = o.status === 'voided'
    const amount = orderDebt(o)
    // Hoá đơn đã huỷ vẫn hiện để đối chiếu nhưng không cộng vào nợ.
    if (!cancelled) balance += amount
    return {
      kind: 'order',
      id: o.id,
      code: o.code,
      at: o.soldAt,
      amount,
      balanceAfter: balance,
      status: cancelled ? 'cancelled' : 'completed',
    }
  })
  return rows.reverse()
}
