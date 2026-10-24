import type { Lot } from '@/api/contract'
import type { BeTransferDetail } from '@/api/adapters/be-transfer-adapter'
import { isRealDomain } from '@/api/real-domains'
import { getOrCreateDefaultLot } from '@/mocks/domain/default-lot'
import { findOrCreateLot, onHandByLot, recordMovement } from '@/mocks/domain/stock'
import { store } from '@/mocks/store'
import { bridgeMfgDate, isBridgeNoLot, toDateOnly } from './stock-bridge-lot'

type Item = BeTransferDetail['items'][number]

/**
 * Replay bước điều chuyển BE vào store mock (đợt 6), theo lô mock `(thuốc, số lô)`:
 * - ship: trừ kho gửi (`transfer_out`); receive: cộng kho nhận (`transfer_in`, tạo lô nếu chưa có);
 * - cancel: chỉ khi đã gửi (`shippedAt`) → hoàn kho gửi, refType `be-stock-transfer-cancel`.
 * Lỗi từng dòng chỉ `console.warn`. No-op khi cầu nối kho không bật.
 */
export function applyBeTransferToStore(
  raw: BeTransferDetail, step: 'ship' | 'receive' | 'cancel', actorId: string
): void {
  if (!isRealDomain('goods-receipt')) return
  if (step === 'cancel' && !raw.shippedAt) return // chưa gửi: kho BE không đổi
  const fromBranchId = raw.fromBranchId ?? raw.fromBranch.id
  const toBranchId = raw.toBranchId ?? raw.toBranch.id
  for (const item of raw.items) {
    const drugId = item.product.id
    if (!store.drugs.some((d) => d.id === drugId)) {
      console.warn(`[stock-bridge] thuốc ${drugId} không có trong store mock, bỏ dòng ${item.batch.batchNumber}`)
      continue
    }
    const lot = resolveLot(drugId, item.batch)
    if (!lot) continue
    if (step === 'ship') takeOut(raw, fromBranchId, drugId, lot, item, actorId)
    else {
      const isCancel = step === 'cancel'
      put(raw, isCancel ? fromBranchId : toBranchId, drugId, lot, item, isCancel, actorId)
    }
  }
}

function resolveLot(drugId: string, batch: Item['batch']): Lot | null {
  if (isBridgeNoLot(batch.batchNumber)) return getOrCreateDefaultLot(drugId)
  const exp = toDateOnly(batch.expiryDate)
  const lot = findOrCreateLot({ drugId, lotNumber: batch.batchNumber, mfgDate: bridgeMfgDate(null, exp), expDate: exp })
  if ('error' in lot) {
    console.warn(`[stock-bridge] ${lot.error} — bỏ dòng`)
    return null
  }
  return lot
}

/** Gửi hàng: trừ kho gửi, chặn ở tồn mock hiện có của lô (thiếu → cảnh báo, không để tồn âm). */
function takeOut(raw: BeTransferDetail, branchId: string, drugId: string, lot: Lot, item: Item, actorId: string): void {
  const available = onHandByLot(branchId, lot.id)
  const qty = Math.min(item.quantity, available)
  if (qty < item.quantity) {
    console.warn(`[stock-bridge] gửi ${raw.code}: lô ${lot.lotNumber} chỉ còn ${available}/${item.quantity} ở mock`)
  }
  if (qty <= 0) return
  const res = recordMovement({
    branchId, drugId, lotId: lot.id, type: 'transfer_out', qtyDelta: -qty,
    refType: 'be-stock-transfer', refId: raw.id, createdBy: actorId,
  })
  if ('error' in res) console.warn(`[stock-bridge] ${res.error}`)
}

/** Nhận hàng (kho nhận, theo số thực nhận) hoặc hoàn do huỷ sau gửi (kho gửi, đủ SL gửi): cộng tồn. */
function put(
  raw: BeTransferDetail, branchId: string, drugId: string, lot: Lot, item: Item, isCancel: boolean, actorId: string
): void {
  const qty = isCancel ? item.quantity : (item.receivedQuantity ?? item.quantity)
  if (qty <= 0) return
  const res = recordMovement({
    branchId, drugId, lotId: lot.id, type: 'transfer_in', qtyDelta: qty,
    refType: isCancel ? 'be-stock-transfer-cancel' : 'be-stock-transfer', refId: raw.id, createdBy: actorId,
  })
  if ('error' in res) console.warn(`[stock-bridge] ${res.error}`)
}
