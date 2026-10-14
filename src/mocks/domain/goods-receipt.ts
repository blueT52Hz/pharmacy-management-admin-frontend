import type { GoodsReceipt } from '@/api/contract'
import { isExpired } from '@/lib/expiry'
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
): { ok: true; receipt: GoodsReceipt } | { error: string; code: string } {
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
  for (const line of lines) {
    const drug = store.drugs.find((d) => d.id === line.drugId)
    if (!drug) {
      return { code: 'DRUG_NOT_FOUND', error: 'Có dòng trỏ tới hàng không tồn tại' }
    }
    // Hàng không theo lô: bỏ qua kiểm tra lô/ngày — sẽ vào lô mặc định.
    if (!drug.trackLots) continue
    if (!line.lotNumber.trim() || !line.mfgDate || !line.expDate) {
      return {
        code: 'LOT_REQUIRED',
        error: `${drug.name}: hàng quản lý theo lô phải có số lô, NSX và HSD`,
      }
    }
    if (line.expDate <= line.mfgDate) {
      return {
        code: 'INVALID_DATES',
        error: `Lô ${line.lotNumber}: hạn dùng phải sau ngày sản xuất`,
      }
    }
    if (isExpired(line.expDate)) {
      return {
        code: 'EXPIRED_LOT',
        error: `Lô ${line.lotNumber} đã hết hạn ngày ${line.expDate}, không thể nhập kho`,
      }
    }
    // Kiểm tra lô trùng số nhưng khác hạn — findOrCreateLot sẽ tạo lô nếu chưa có,
    // nên ở vòng kiểm tra chỉ đọc, không gọi nó.
    const existingLot = store.lots.find(
      (l) => l.drugId === line.drugId && l.lotNumber === line.lotNumber
    )
    if (existingLot && existingLot.expDate !== line.expDate) {
      return {
        code: 'LOT_DATE_CONFLICT',
        error: `Lô ${line.lotNumber} đã tồn tại với hạn dùng ${existingLot.expDate}`,
      }
    }
  }

  // --- Vòng 2: ghi thật ---
  for (const line of lines) {
    const drug = store.drugs.find((d) => d.id === line.drugId)!
    const lot = drug.trackLots
      ? findOrCreateLot({
          drugId: line.drugId,
          lotNumber: line.lotNumber,
          mfgDate: line.mfgDate,
          expDate: line.expDate,
        })
      : getOrCreateDefaultLot(line.drugId)
    if ('error' in lot) return { code: 'LOT_DATE_CONFLICT', error: lot.error }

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
      occurredAt: `${receipt.receiptDate}T00:00:00.000Z`,
    })
    if ('error' in mv) return { code: 'MOVEMENT_FAILED', error: mv.error }
    applyPurchaseCost({
      branchId: receipt.branchId,
      drugId: line.drugId,
      qtyBefore,
      qtyIn: line.qtyInBase,
      unitCostBase: line.qtyInBase > 0 ? line.lineAmount / line.qtyInBase : 0,
    })
  }

  receipt.status = 'confirmed'
  // Mốc của dòng "Nhập hàng" trong sổ nợ NCC.
  receipt.confirmedAt = new Date().toISOString()
  return { ok: true, receipt }
}

/** Tính qtyInBase và lineAmount từ dòng người dùng nhập. */
export function computeLine(input: {
  drugId: string
  unitId: string
  qty: number
  unitCost: number
}): { qtyInBase: number; lineAmount: number } | { error: string } {
  const conv = store.drugUnitConversions.find(
    (c) => c.drugId === input.drugId && c.unitId === input.unitId
  )
  if (!conv) {
    return { error: 'Đơn vị không thuộc thuốc này' }
  }
  return {
    qtyInBase: Math.round(input.qty * conv.factor),
    lineAmount: input.qty * input.unitCost,
  }
}
