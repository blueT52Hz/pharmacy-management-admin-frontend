import type { Lot, StockMovementType } from '@/api/contract'
import type { BeAdjustmentDetail } from '@/api/adapters/be-adjustment-adapter'
import { isRealDomain } from '@/api/real-domains'
import { getOrCreateDefaultLot } from '@/mocks/domain/default-lot'
import { findOrCreateLot, onHandByLot, recordMovement } from '@/mocks/domain/stock'
import { store } from '@/mocks/store'
import { bridgeMfgDate, isBridgeNoLot, toDateOnly } from './stock-bridge-lot'

/** Loại movement mock theo `type` phiếu điều chỉnh BE (design Phần A). */
const MOVEMENT_BY_TYPE: Record<string, StockMovementType> = {
  STOCK_TAKE: 'adjustment',
  DISPOSE: 'disposal',
  RETURN_TO_SUPPLIER: 'purchase_return',
  OTHER: 'internal_use',
}

/**
 * Replay xác nhận phiếu điều chỉnh BE vào store mock (đợt 6): POS/tồn kho mock đổi ngay, không cần F5.
 * Chỉ áp delta của phiếu; lỗi từng dòng chỉ `console.warn` — BE đã ghi xong, không làm hỏng mutation.
 * Không đổi giá vốn. No-op khi cầu nối kho không bật (`goods-receipt` không thật).
 */
/** Huỷ phiếu ĐÃ XÁC NHẬN ở BE (đảo bút toán) → đảo delta trong store mock. */
export function applyBeAdjustmentCancelToStore(raw: BeAdjustmentDetail, actorId: string): void {
  applyBeAdjustmentToStore({ ...raw, items: raw.items.map((it) => ({ ...it, quantity: -it.quantity })) }, actorId)
}

export function applyBeAdjustmentToStore(raw: BeAdjustmentDetail, actorId: string): void {
  if (!isRealDomain('goods-receipt')) return
  const branchId = raw.branchId ?? raw.branch.id
  const type: StockMovementType = MOVEMENT_BY_TYPE[raw.type] ?? 'adjustment'
  for (const item of raw.items) {
    // Phiếu kiểm kê: delta BE đã là actual − system (item.quantity); lô khoá/hết hạn không vào store.
    const delta = item.quantity
    if (!delta) continue
    // status có thể vắng (schema nullish) → chỉ bỏ khi biết chắc lô bị khoá/thu hồi.
    if (item.batch.status && item.batch.status !== 'AVAILABLE') continue
    const drugId = item.product.id
    if (!store.drugs.some((d) => d.id === drugId)) {
      console.warn(`[stock-bridge] thuốc ${drugId} không có trong store mock, bỏ dòng ${item.batch.batchNumber}`)
      continue
    }
    const lot = resolveLot(drugId, item.batch)
    if (!lot) continue
    let qtyDelta = delta
    if (delta < 0) {
      // Giảm tồn: chặn ở tồn mock hiện có của lô (đã bán ở mock thì thiếu → cảnh báo, không để tồn âm).
      const available = onHandByLot(branchId, lot.id)
      qtyDelta = -Math.min(-delta, available)
      if (qtyDelta !== delta) {
        console.warn(`[stock-bridge] ${raw.code}: lô ${lot.lotNumber} chỉ còn ${available}/${-delta} ở mock`)
      }
      if (qtyDelta === 0) continue
    }
    const res = recordMovement({
      branchId, drugId, lotId: lot.id, type, qtyDelta,
      refType: 'be-stock-adjustment', refId: raw.id, createdBy: actorId,
      occurredAt: raw.confirmedAt ?? undefined,
    })
    if ('error' in res) console.warn(`[stock-bridge] ${res.error}`)
  }
}

/** Lô mock theo (thuốc, số lô) — `KHONG-LO` → lô mặc định; lệch hạn với lô mock cùng số → warn, bỏ dòng. */
function resolveLot(
  drugId: string, batch: BeAdjustmentDetail['items'][number]['batch']
): Lot | null {
  if (isBridgeNoLot(batch.batchNumber)) return getOrCreateDefaultLot(drugId)
  const exp = toDateOnly(batch.expiryDate)
  const lot = findOrCreateLot({
    drugId, lotNumber: batch.batchNumber, mfgDate: bridgeMfgDate(null, exp), expDate: exp,
  })
  if ('error' in lot) {
    console.warn(`[stock-bridge] ${lot.error} — bỏ dòng`)
    return null
  }
  return lot
}
