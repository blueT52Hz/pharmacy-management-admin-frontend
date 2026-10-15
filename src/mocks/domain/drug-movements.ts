import type { DrugMovementRow, StockMovement } from '@/api/contract'
import { store } from '@/mocks/store'

/** Mã chứng từ hiển thị từ refType/refId. Không tìm thấy thì trả refId. */
function refCodeOf(m: StockMovement): string {
  switch (m.refType) {
    case 'goods_receipt':
      return store.goodsReceipts.find((r) => r.id === m.refId)?.code ?? m.refId
    case 'sales_order':
    case 'sales_order_void':
      return store.salesOrders.find((o) => o.id === m.refId)?.code ?? m.refId
    case 'stock_transfer':
    case 'stock_transfer_cancel':
      return store.stockTransfers.find((t) => t.id === m.refId)?.code ?? m.refId
    case 'stock_count':
      return store.stockCounts.find((c) => c.id === m.refId)?.code ?? m.refId
    case 'purchase_return':
    case 'purchase_return_cancel':
      return store.purchaseReturns.find((r) => r.id === m.refId)?.code ?? m.refId
    case 'seed':
      return 'Dữ liệu mẫu'
    case 'opening':
      return 'Tồn đầu kỳ'
    default:
      return m.refId
  }
}

/**
 * Thẻ kho của một hàng tại một chi nhánh. Tính tồn chạy theo thứ tự thời gian
 * (cũ → mới, phá hoà theo id) rồi đảo lại để hiện mới nhất trước.
 */
export function buildMovementRows(branchId: string, drugId: string): DrugMovementRow[] {
  const ms = store.stockMovements
    .filter((m) => m.branchId === branchId && m.drugId === drugId)
    .sort((a, b) =>
      a.occurredAt === b.occurredAt ? a.id.localeCompare(b.id) : a.occurredAt < b.occurredAt ? -1 : 1
    )
  let balance = 0
  const rows = ms.map((m) => {
    balance += m.qtyDelta
    return {
      id: m.id,
      occurredAt: m.occurredAt,
      type: m.type,
      refCode: refCodeOf(m),
      lotNumber: store.lots.find((l) => l.id === m.lotId)?.lotNumber ?? '',
      qtyDelta: m.qtyDelta,
      balanceAfter: balance,
    }
  })
  return rows.reverse()
}
