import { store } from '@/mocks/store'
import { toDqgDateTime } from './dqg-draft-builders'
import { createTransaction } from './dqg-transaction'
import type { DqgDraftItem } from './dqg-types'

/**
 * Phiếu xuất dùng nội bộ → `stock-out`, `reason = other` ("Xuất khác", spec v1.1 tr.42).
 * Mỗi LÔ một item (batch_no bắt buộc); đơn vị gốc; price = giá vốn đã chụp (không có giá bán).
 * CỐ Ý không gửi `note`: ghi chú tự do có thể chứa tên người nhận. docs/dqg-field-mapping.md mục 7.4.
 */
export function enqueueInternalUse(id: string): void {
  const doc = store.internalUses.find((x) => x.id === id)
  if (!doc) return
  const items: DqgDraftItem[] = []
  for (const l of store.internalUseLines.filter((x) => x.internalUseId === id)) {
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
      price: l.unitCost ?? 0,
    })
  }
  if (items.length === 0) return
  createTransaction('stock_out', doc.id, doc.code, doc.branchId, {
    transactionDate: toDqgDateTime(doc.usedAt),
    reason: 'other',
    referenceNumber: doc.code,
    items,
  })
}
