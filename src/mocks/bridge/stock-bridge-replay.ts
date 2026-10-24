import type { Lot } from '@/api/contract'
import type { BeReceiptDetail } from '@/api/adapters/be-goods-receipt-adapter'
import { allocateLineValues } from '@/lib/goods-receipt-amounts'
import { applyPurchaseCost } from '@/mocks/domain/drug-cost'
import { getOrCreateDefaultLot } from '@/mocks/domain/default-lot'
import { findOrCreateLot, onHandByDrug, onHandByLot, recordMovement } from '@/mocks/domain/stock'
import { store } from '@/mocks/store'
import { linkDrugSupplier } from './stock-bridge'
import { bridgeMfgDate, isBridgeNoLot, toDateOnly } from './stock-bridge-lot'

/**
 * Replay xác nhận/huỷ phiếu nhập BE vào store mock (đợt 4): POS/tồn kho mock thấy lô mới ngay, không cần F5.
 * Chỉ áp delta của phiếu (không nạp lại toàn bộ) để giữ thao tác mock khác trong phiên. F5 → nạp lại từ BE.
 * Lỗi từng dòng chỉ `console.warn` và bỏ dòng đó — BE đã ghi xong, không làm hỏng mutation.
 */
export function applyBeReceiptToStore(raw: BeReceiptDetail, mode: 'confirm' | 'cancel', actorId: string): void {
  // Huỷ phiếu nháp/chưa từng xác nhận: kho BE không đổi → không có gì để đảo.
  if (mode === 'cancel' && !raw.confirmedAt) return
  const branchId = raw.branch.id
  // Giá vốn lô = thành tiền dòng đã phân bổ giảm giá phiếu + chi phí (cùng thuật toán BE `allocateUnitCosts`).
  const adj = (raw.supplierExpenseAmount ?? 0) + (raw.otherExpenseAmount ?? 0) - raw.discountAmount
  const values = allocateLineValues(raw.items.map((i) => i.totalPrice), raw.items.map((i) => i.baseQuantity), adj)
  for (const [index, item] of raw.items.entries()) {
    const drugId = item.productId
    if (!store.drugs.some((d) => d.id === drugId)) {
      console.warn(`[stock-bridge] thuốc ${drugId} không có trong store mock, bỏ dòng ${item.batchNumber}`)
      continue
    }
    const lot = resolveLot(drugId, item.batchNumber, item.manufacturingDate, item.expiryDate)
    if (!lot) continue
    if (mode === 'confirm') {
      confirmLine(raw, branchId, drugId, lot, item, values[index], actorId)
      linkDrugSupplier(drugId, raw.supplier.id)
    } else cancelLine(raw, branchId, drugId, lot, item.baseQuantity, actorId)
  }
}

/** Tồn đầu BE (`POST /stock/opening`, hàng không theo lô) → lô mặc định trong store mock, giá vốn như phiếu nhập. */
export function applyBeOpeningStockToStore(
  branchId: string, drugId: string, qtyInBase: number, unitCost: number, actorId: string
): void {
  const lot = getOrCreateDefaultLot(drugId)
  const qtyBefore = onHandByDrug(branchId, drugId)
  const res = recordMovement({
    branchId, drugId, lotId: lot.id, type: 'opening', qtyDelta: qtyInBase,
    refType: 'opening', refId: drugId, createdBy: actorId,
  })
  if ('error' in res) {
    console.warn(`[stock-bridge] tồn đầu ${drugId}: ${res.error}`)
    return
  }
  applyPurchaseCost({ branchId, drugId, qtyBefore, qtyIn: qtyInBase, unitCostBase: unitCost })
}

/** Lô mock theo (thuốc, số lô BE): `KHONG-LO` → lô mặc định; chưa có thì tạo (lệch hạn → warn, null). */
export function resolveLot(drugId: string, batchNumber: string, mfg: string | null | undefined, expiry: string): Lot | null {
  if (isBridgeNoLot(batchNumber)) return getOrCreateDefaultLot(drugId)
  const exp = toDateOnly(expiry)
  const lot = findOrCreateLot({ drugId, lotNumber: batchNumber, mfgDate: bridgeMfgDate(mfg, exp), expDate: exp })
  if ('error' in lot) {
    console.warn(`[stock-bridge] ${lot.error} — bỏ dòng`)
    return null
  }
  return lot
}

function confirmLine(
  raw: BeReceiptDetail, branchId: string, drugId: string, lot: Lot,
  item: BeReceiptDetail['items'][number], allocatedValue: number, actorId: string
): void {
  const qtyBefore = onHandByDrug(branchId, drugId) // đọc TRƯỚC khi ghi movement (bình quân gia quyền)
  const res = recordMovement({
    branchId, drugId, lotId: lot.id, type: 'receipt', qtyDelta: item.baseQuantity,
    refType: 'goods-receipt', refId: raw.id, createdBy: actorId, occurredAt: raw.confirmedAt ?? undefined,
  })
  if ('error' in res) {
    console.warn(`[stock-bridge] ${res.error}`)
    return
  }
  // Giá vốn theo đơn vị gốc = giá trị đã phân bổ / SL gốc, làm tròn như BE.
  applyPurchaseCost({
    branchId, drugId, qtyBefore, qtyIn: item.baseQuantity,
    unitCostBase: item.baseQuantity > 0 ? Math.round(allocatedValue / item.baseQuantity) : 0,
  })
}

/** Đảo nhập kho: chặn ở tồn mock hiện có của lô (đã bán ở mock thì thiếu → cảnh báo, không để tồn âm). */
function cancelLine(raw: BeReceiptDetail, branchId: string, drugId: string, lot: Lot, baseQty: number, actorId: string): void {
  const available = onHandByLot(branchId, lot.id)
  const qty = Math.min(baseQty, available)
  if (qty < baseQty) {
    console.warn(`[stock-bridge] huỷ ${raw.code}: lô ${lot.lotNumber} chỉ còn ${available}/${baseQty} ở mock`)
  }
  if (qty <= 0) return
  recordMovement({
    branchId, drugId, lotId: lot.id, type: 'receipt', qtyDelta: -qty,
    refType: 'goods-receipt-cancel', refId: raw.id, createdBy: actorId,
  })
}
