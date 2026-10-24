import type { BeBatchStatusChange, Lot } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { getOrCreateDefaultLot } from '@/mocks/domain/default-lot'
import { findOrCreateLot, onHandByLot, recordMovement } from '@/mocks/domain/stock'
import { store } from '@/mocks/store'
import { bridgeMfgDate, isBridgeNoLot, toDateOnly } from './stock-bridge-lot'

/**
 * Replay đổi trạng thái lô BE (khoá/mở/thu hồi) vào store mock (đợt 5): POS/tồn kho mock thấy ngay, không cần F5.
 * Đích: lô AVAILABLE → `availableQuantity` của BE; QUARANTINE/RECALLED → 0 (POS mock không bán lô khoá).
 * Chỉ ghi chênh lệch (adjustment) để giữ thao tác mock khác trong phiên. Lỗi từng dòng chỉ `console.warn`.
 * No-op khi cầu nối kho chưa bật (`goods-receipt` chưa thật) vì store mock không phải tồn BE.
 */
export function applyBeBatchStatusToStore(changes: BeBatchStatusChange[], actorId: string): void {
  if (!isRealDomain('goods-receipt')) return
  for (const change of changes) {
    if (!store.drugs.some((d) => d.id === change.productId)) {
      console.warn(`[stock-bridge] thuốc ${change.productId} không có trong store mock, bỏ lô ${change.batchNumber}`)
      continue
    }
    const target = targetQty(change)
    if (target === null) continue
    const lot = resolveLot(change, target)
    if (!lot) continue
    const delta = target - onHandByLot(change.branchId, lot.id)
    if (delta === 0) continue
    const res = recordMovement({
      branchId: change.branchId, drugId: change.productId, lotId: lot.id, type: 'adjustment', qtyDelta: delta,
      refType: 'be-batch-status', refId: change.batchId, createdBy: actorId,
    })
    if ('error' in res) console.warn(`[stock-bridge] ${res.error}`)
  }
}

/** Tồn đích của lô tại chi nhánh; AVAILABLE thiếu số lượng → bỏ (null) thay vì đoán. */
function targetQty(change: BeBatchStatusChange): number | null {
  if (change.status !== 'AVAILABLE') return 0
  if (typeof change.availableQuantity !== 'number' || change.availableQuantity < 0) {
    console.warn(`[stock-bridge] lô ${change.batchNumber} AVAILABLE thiếu availableQuantity, bỏ`)
    return null
  }
  return Math.trunc(change.availableQuantity) // nhất quán cầu nối đợt 4; schema tồn mock là int
}

/**
 * Tra lô mock theo (thuốc, số lô). Lô chưa có chỉ tạo khi cần tồn > 0 (mở khoá) — khoá một lô
 * không có trong store thì không có gì để đảo. Hạn lệch lô mock cùng số → cảnh báo, bỏ.
 */
function resolveLot(change: BeBatchStatusChange, target: number): Lot | null {
  const { productId, batchNumber } = change
  if (isBridgeNoLot(batchNumber)) {
    // Đích 0 mà thuốc chưa có lô mặc định → không tạo lô rỗng.
    if (target <= 0) return store.lots.find((l) => l.drugId === productId && l.isDefault) ?? null
    return getOrCreateDefaultLot(productId)
  }
  const existing = store.lots.find((l) => l.drugId === productId && l.lotNumber === batchNumber)
  const expiry = change.expiryDate ? toDateOnly(change.expiryDate) : null
  if (existing) {
    if (expiry && existing.expDate !== expiry) {
      console.warn(`[stock-bridge] lô ${batchNumber} hạn lệch (mock ${existing.expDate} ≠ BE ${expiry}), bỏ`)
      return null
    }
    return existing
  }
  if (target <= 0) return null
  if (!expiry) {
    console.warn(`[stock-bridge] lô ${batchNumber} chưa có trong store và thiếu expiryDate, bỏ`)
    return null
  }
  const lot = findOrCreateLot({
    drugId: productId, lotNumber: batchNumber, mfgDate: bridgeMfgDate(change.manufacturingDate, expiry), expDate: expiry,
  })
  if ('error' in lot) {
    console.warn(`[stock-bridge] ${lot.error} — bỏ`)
    return null
  }
  return lot
}
