import { store } from '@/mocks/store'
import { toDqgDateTime } from './dqg-draft-builders'
import { createTransaction } from './dqg-transaction'
import type { DqgDraftItem } from './dqg-types'

/**
 * Phiếu trả hàng nhập → `stock-out`, `reason = return` ("Xuất trả hàng nhà cung cấp", spec v1.1 tr.42).
 * Mỗi LÔ một item; đơn vị gốc; price = giá trả lại. `supplier_id` của DQG chưa có ánh xạ → không gửi
 * (giống phiếu nhập không gửi mã NCC). Không gửi ghi chú tự do.
 */
export function enqueuePurchaseReturn(id: string): void {
  const doc = store.purchaseReturns.find((x) => x.id === id)
  if (!doc) return
  const items: DqgDraftItem[] = []
  for (const l of store.purchaseReturnLines.filter((x) => x.returnId === id)) {
    const drug = store.drugs.find((d) => d.id === l.drugId)
    const lot = store.lots.find((x) => x.id === l.lotId)
    // Hàng hóa thường (type 'goods') không liên thông DQG → bỏ dòng.
    if (!drug || !lot || drug.type !== 'drug') continue
    items.push({
      drugId: l.drugId,
      unitId: drug.baseUnitId,
      quantity: l.qty,
      batchNo: lot.lotNumber,
      expiryDate: lot.expDate,
      price: l.returnPrice,
    })
  }
  if (items.length === 0) return
  createTransaction('stock_out', doc.id, doc.code, doc.branchId, {
    transactionDate: toDqgDateTime(doc.returnedAt),
    reason: 'return',
    referenceNumber: doc.code,
    items,
  })
}
