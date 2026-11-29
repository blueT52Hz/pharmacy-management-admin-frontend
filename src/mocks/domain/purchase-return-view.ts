import { DISPOSAL_CANCELLABLE_DQG, type PurchaseReturn, type PurchaseReturnDetail, type PurchaseReturnSummary, type Session } from '@/api/contract'
import { can } from '@/lib/authz'
import { formatLotNumber } from '@/lib/default-lot'
import { store } from '@/mocks/store'
import { dqgTxOfPurchaseReturn } from './purchase-return'

/** Dòng của một phiếu (tham chiếu thẳng vào store). */
export const linesOfPurchaseReturn = (id: string) => store.purchaseReturnLines.filter((l) => l.returnId === id)

const userName = (id?: string) => (id ? (store.users.find((u) => u.id === id)?.fullName ?? id) : '—')

/** Phiếu + tên tra sẵn. Tiền NCC trả / Tính vào công nợ chỉ trả khi có quyền xem công nợ NCC (như Nhập hàng). */
export function toPurchaseReturnSummary(d: PurchaseReturn, s: Session): PurchaseReturnSummary {
  const lines = linesOfPurchaseReturn(d.id)
  const supplier = store.suppliers.find((x) => x.id === d.supplierId)
  return {
    ...d,
    ...(can(s, 'supplier-debt:read') ? {} : { supplierPaid: 0, debtAmount: 0 }),
    supplierCode: supplier?.code ?? '',
    supplierName: supplier?.name ?? d.supplierId,
    branchName: store.branches.find((b) => b.id === d.branchId)?.name ?? d.branchId,
    createdByName: userName(d.createdBy),
    returnerName: userName(d.returnerId),
    goodsReceiptCode: d.goodsReceiptId ? store.goodsReceipts.find((r) => r.id === d.goodsReceiptId)?.code : undefined,
    totalQty: lines.reduce((s, l) => s + l.qty, 0),
    itemCount: new Set(lines.map((l) => l.drugId)).size,
    dqgStatus: dqgTxOfPurchaseReturn(d.id)?.status,
    dqgLocked: ![...DISPOSAL_CANCELLABLE_DQG, undefined].includes(dqgTxOfPurchaseReturn(d.id)?.status),
  }
}

/** Chi tiết: ghép mã/tên thuốc, đơn vị gốc, số lô, HSD — lô đã hết tồn vẫn hiện đúng. */
export function toPurchaseReturnDetail(d: PurchaseReturn, s: Session): PurchaseReturnDetail {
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
  return { ...toPurchaseReturnSummary(d, s), lines }
}
