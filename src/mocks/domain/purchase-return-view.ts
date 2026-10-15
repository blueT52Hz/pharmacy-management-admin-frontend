import type { PurchaseReturn, PurchaseReturnDetail, PurchaseReturnSummary } from '@/api/contract'
import { formatLotNumber } from '@/lib/default-lot'
import { store } from '@/mocks/store'
import { dqgTxOfPurchaseReturn } from './purchase-return'

/** Dòng của một phiếu (tham chiếu thẳng vào store). */
export const linesOfPurchaseReturn = (id: string) => store.purchaseReturnLines.filter((l) => l.returnId === id)

const userName = (id?: string) => (id ? (store.users.find((u) => u.id === id)?.fullName ?? id) : '—')

export function toPurchaseReturnSummary(d: PurchaseReturn): PurchaseReturnSummary {
  const lines = linesOfPurchaseReturn(d.id)
  const supplier = store.suppliers.find((s) => s.id === d.supplierId)
  return {
    ...d,
    supplierCode: supplier?.code ?? '',
    supplierName: supplier?.name ?? d.supplierId,
    branchName: store.branches.find((b) => b.id === d.branchId)?.name ?? d.branchId,
    createdByName: userName(d.createdBy),
    returnerName: userName(d.returnerId),
    goodsReceiptCode: d.goodsReceiptId ? store.goodsReceipts.find((r) => r.id === d.goodsReceiptId)?.code : undefined,
    totalQty: lines.reduce((s, l) => s + l.qty, 0),
    itemCount: new Set(lines.map((l) => l.drugId)).size,
    dqgStatus: dqgTxOfPurchaseReturn(d.id)?.status,
  }
}

/** Chi tiết: ghép mã/tên thuốc, đơn vị gốc, số lô, HSD — lô đã hết tồn vẫn hiện đúng. */
export function toPurchaseReturnDetail(d: PurchaseReturn): PurchaseReturnDetail {
  const lines = linesOfPurchaseReturn(d.id).map((l) => {
    const drug = store.drugs.find((x) => x.id === l.drugId)
    const lot = store.lots.find((x) => x.id === l.lotId)
    return {
      ...l,
      drugCode: drug?.code ?? '',
      drugName: drug?.name ?? '—',
      unitName: store.units.find((u) => u.id === drug?.baseUnitId)?.name ?? '',
      lotNumber: lot ? formatLotNumber(lot.lotNumber) : '—',
      expDate: lot?.expDate ?? '',
    }
  })
  return { ...toPurchaseReturnSummary(d), lines }
}
