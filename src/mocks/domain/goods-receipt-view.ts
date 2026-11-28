import type { GoodsReceipt, GoodsReceiptSummary, GoodsReceiptWithLines, Session } from '@/api/contract'
import { can } from '@/lib/authz'
import { receiptDebtInfo } from '@/mocks/domain/supplier-debt'
import { store } from '@/mocks/store'

const userName = (id?: string) => (id ? (store.users.find((u) => u.id === id)?.fullName ?? '') : '')

/** Phiếu + tên tra sẵn + Đã trả/Còn nợ (chỉ khi có quyền xem công nợ NCC). */
export function toReceiptSummary(r: GoodsReceipt, s: Session): GoodsReceiptSummary {
  const lines = store.goodsReceiptLines.filter((l) => l.receiptId === r.id)
  const supplier = store.suppliers.find((x) => x.id === r.supplierId)
  return {
    ...r,
    ...(can(s, 'supplier-debt:read') ? receiptDebtInfo(r) : { paidAmount: 0, debtAmount: 0 }),
    supplierCode: supplier?.code ?? '',
    supplierName: supplier?.name ?? '',
    branchName: store.branches.find((b) => b.id === r.branchId)?.name ?? '',
    createdByName: userName(r.createdBy),
    // Phiếu cũ chưa có Người nhập → người tạo.
    receiverName: userName(r.receiverId ?? r.createdBy),
    totalQty: lines.reduce((sum, l) => sum + l.qty, 0),
    itemCount: new Set(lines.map((l) => `${l.drugId}|${l.unitId}`)).size,
  }
}

/** Chi tiết: summary + dòng kèm mã/tên hàng, tên ĐVT. */
export function toReceiptDetail(r: GoodsReceipt, s: Session): GoodsReceiptWithLines {
  return {
    ...toReceiptSummary(r, s),
    returnedAmount: 0,
    lines: store.goodsReceiptLines
      .filter((l) => l.receiptId === r.id)
      .map((l) => {
        const drug = store.drugs.find((d) => d.id === l.drugId)
        return {
          ...l,
          drugCode: drug?.code ?? '',
          drugName: drug?.name ?? '',
          unitName: store.units.find((u) => u.id === l.unitId)?.name ?? '',
        }
      }),
  }
}
