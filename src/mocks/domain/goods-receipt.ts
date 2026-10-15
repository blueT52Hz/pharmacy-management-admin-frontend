import type { GoodsReceipt } from '@/api/contract'
import { isExpired } from '@/lib/expiry'
import { allocateLineValues } from '@/lib/goods-receipt-amounts'
import { store } from '@/mocks/store'
import { getOrCreateDefaultLot } from './default-lot'
import { applyPurchaseCost } from './drug-cost'
import { findOrCreateLot, onHandByDrug, recordMovement } from './stock'

/**
 * Xác nhận phiếu nhập: sinh lô, ghi movement, cộng tồn, đổi status.
 *
 * Tất cả kiểm tra phải chạy TRƯỚC khi ghi bất cứ thứ gì — nếu dòng thứ 3 lỗi
 * mà dòng 1 và 2 đã cộng tồn thì phiếu vẫn draft nhưng kho đã tăng, và lần
 * xác nhận sau sẽ cộng thêm lần nữa.
 */
export function confirmReceipt(
  receiptId: string,
  userId: string
): { ok: true; receipt: GoodsReceipt } | { error: string; code: string; drugId?: string } {
  const receipt = store.goodsReceipts.find((r) => r.id === receiptId)
  if (!receipt) return { code: 'NOT_FOUND', error: 'Không tìm thấy phiếu nhập' }

  // Chặn xác nhận hai lần — nếu không, tồn kho cộng dồn mà không có lỗi nào.
  if (receipt.status !== 'draft') {
    return {
      code: 'INVALID_STATUS',
      error: `Phiếu đang ở trạng thái "${receipt.status}", chỉ xác nhận được phiếu nháp`,
    }
  }

  const lines = store.goodsReceiptLines.filter((l) => l.receiptId === receiptId)
  if (lines.length === 0) {
    return { code: 'EMPTY_RECEIPT', error: 'Phiếu nhập không có dòng nào' }
  }

  // --- Vòng 1: kiểm tra toàn bộ, chưa ghi gì ---
  const lotDates = new Map<string, string>()
  for (const line of lines) {
    const drug = store.drugs.find((d) => d.id === line.drugId)
    if (!drug) {
      return { code: 'DRUG_NOT_FOUND', error: 'Có dòng trỏ tới hàng không tồn tại' }
    }
    // Hàng không theo lô: bỏ qua kiểm tra lô/ngày — sẽ vào lô mặc định.
    if (!drug.trackLots) continue
    if (!line.lotNumber.trim()) {
      return { code: 'LOT_REQUIRED', error: `${drug.code}: chưa nhập Lô cho sản phẩm`, drugId: drug.id }
    }
    if (!line.mfgDate || !line.expDate) {
      return { code: 'LOT_REQUIRED', error: `${drug.code}: lô ${line.lotNumber} thiếu ngày sản xuất hoặc hạn sử dụng`, drugId: drug.id }
    }
    if (line.expDate <= line.mfgDate) {
      return { code: 'INVALID_DATES', error: `Lô ${line.lotNumber}: hạn dùng phải sau ngày sản xuất`, drugId: drug.id }
    }
    if (isExpired(line.expDate)) {
      return { code: 'EXPIRED_LOT', error: `Lô ${line.lotNumber} đã hết hạn ngày ${line.expDate}, không thể nhập kho`, drugId: drug.id }
    }
    // Cùng phiếu: hai dòng cùng thuốc + cùng số lô nhưng khác hạn → xung đột (trước khi ghi).
    const lotKey = `${line.drugId}|${line.lotNumber.trim().toLowerCase()}`
    const seenExp = lotDates.get(lotKey)
    if (seenExp !== undefined && seenExp !== line.expDate) {
      return { code: 'LOT_DATE_CONFLICT', error: `Lô ${line.lotNumber} xuất hiện trong phiếu với hai hạn dùng khác nhau`, drugId: line.drugId }
    }
    lotDates.set(lotKey, line.expDate)
    // Kiểm tra lô trùng số nhưng khác hạn — findOrCreateLot sẽ tạo lô nếu chưa có,
    // nên ở vòng kiểm tra chỉ đọc, không gọi nó.
    const existingLot = store.lots.find(
      (l) => l.drugId === line.drugId && l.lotNumber === line.lotNumber
    )
    if (existingLot && existingLot.expDate !== line.expDate) {
      return {
        code: 'LOT_DATE_CONFLICT',
        error: `Lô ${line.lotNumber} đã tồn tại với hạn dùng ${existingLot.expDate}`,
        drugId: line.drugId,
      }
    }
  }

  // Phân bổ giảm giá phiếu + mọi chi phí nhập vào giá trị từng dòng → giá vốn (spec §2.4).
  const adj = (receipt.supplierExpense ?? 0) + (receipt.otherExpense ?? 0) - (receipt.discount ?? 0)
  const values = allocateLineValues(lines.map((l) => l.lineAmount), lines.map((l) => l.qtyInBase), adj)

  // --- Vòng 2: ghi thật ---
  for (const [i, line] of lines.entries()) {
    const drug = store.drugs.find((d) => d.id === line.drugId)!
    const lot = drug.trackLots
      ? findOrCreateLot({
          drugId: line.drugId,
          lotNumber: line.lotNumber,
          mfgDate: line.mfgDate,
          expDate: line.expDate,
        })
      : getOrCreateDefaultLot(line.drugId)
    if ('error' in lot) return { code: 'LOT_DATE_CONFLICT', error: lot.error, drugId: line.drugId }

    // Đọc tồn TRƯỚC khi ghi movement — giá vốn bình quân cần tồn cũ.
    const qtyBefore = onHandByDrug(receipt.branchId, line.drugId)
    const mv = recordMovement({
      branchId: receipt.branchId,
      drugId: line.drugId,
      lotId: lot.id,
      type: 'receipt',
      qtyDelta: line.qtyInBase,
      refType: 'goods_receipt',
      refId: receipt.id,
      createdBy: userId,
      // Phiếu cũ chỉ-ngày giữ 00:00Z; phiếu mới dùng đúng mốc giờ đã nhập.
      occurredAt: receipt.receiptDate.length <= 10 ? `${receipt.receiptDate}T00:00:00.000Z` : receipt.receiptDate,
    })
    if ('error' in mv) return { code: 'MOVEMENT_FAILED', error: mv.error }
    applyPurchaseCost({
      branchId: receipt.branchId,
      drugId: line.drugId,
      qtyBefore,
      qtyIn: line.qtyInBase,
      unitCostBase: line.qtyInBase > 0 ? values[i] / line.qtyInBase : 0,
    })
  }

  receipt.status = 'confirmed'
  // Mốc của dòng "Nhập hàng" trong sổ nợ NCC.
  receipt.confirmedAt = new Date().toISOString()
  receipt.updatedAt = receipt.confirmedAt
  return { ok: true, receipt }
}

/** Tính qtyInBase và lineAmount (= qty × (đơn giá − giảm giá/đv)) từ dòng người dùng nhập. */
export function computeLine(input: {
  drugId: string
  unitId: string
  qty: number
  unitCost: number
  discount: number
}): { qtyInBase: number; lineAmount: number } | { error: string } {
  const conv = store.drugUnitConversions.find(
    (c) => c.drugId === input.drugId && c.unitId === input.unitId
  )
  if (!conv) {
    return { error: 'Đơn vị không thuộc thuốc này' }
  }
  if (input.discount > input.unitCost) {
    return { error: 'Giảm giá không được lớn hơn đơn giá' }
  }
  return {
    qtyInBase: Math.round(input.qty * conv.factor),
    lineAmount: Math.round(input.qty * (input.unitCost - input.discount)),
  }
}
