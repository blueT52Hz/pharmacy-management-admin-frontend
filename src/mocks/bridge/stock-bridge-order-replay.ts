import type { BeOrderDetail } from '@/api/adapters/be-order-adapter'
import { isRealDomain } from '@/api/real-domains'
import { onHandByLot, recordMovement } from '@/mocks/domain/stock'
import { store } from '@/mocks/store'
import { copyBeOrderToStore, resolveBeOrderLot } from './sales-order-bridge-copy'

const HOLD_REF = 'be-order-hold'
const RELEASE_REF = 'be-order-release'
const VOID_REF = 'be-order-void'

/** Đơn này đã có movement `refType` chưa — chống áp trùng (mutation retry / replay 2 lần). */
const hasMovement = (refType: string, refId: string) =>
  store.stockMovements.some((m) => m.refType === refType && m.refId === refId)

/**
 * Replay đơn bán BE vào store mock (đợt 7, design Phần D). Tồn mock = `available` BE nên bám biến động available:
 * - `create`: BE giữ hàng → trừ mock theo `batches` của đơn (refType `be-order-hold`).
 * - `pay`: tồn không đổi (BE trừ onHand và nhả giữ cùng lúc) → chỉ ghi bản sao hoá đơn.
 * - `cancel`: nhả giữ → hoàn lại (refType `be-order-release`); đúng cả khi đơn tạo trước F5 (lúc nạp available đã trừ phần giữ).
 * - `void`: huỷ hoá đơn đã thu → hàng về đúng lô (refType `be-order-void`), bản sao hoá đơn chuyển 'voided'.
 * Lỗi từng dòng chỉ `console.warn` — BE đã ghi xong. No-op khi cầu nối kho không bật (`goods-receipt` không thật).
 */
export function applyBeOrderToStore(
  raw: BeOrderDetail,
  step: 'create' | 'pay' | 'cancel' | 'void',
  actorId: string,
  opts?: { customerId?: string }
): void {
  if (!isRealDomain('goods-receipt')) return
  if (step === 'pay') {
    copyBeOrderToStore(raw, opts)
    return
  }
  if (step === 'void') {
    const copy = store.salesOrders.find((o) => o.id === raw.id)
    if (copy) copy.status = 'voided'
  }
  const refType = step === 'create' ? HOLD_REF : step === 'void' ? VOID_REF : RELEASE_REF
  if (hasMovement(refType, raw.id)) return
  const branchId = raw.branchId ?? raw.branch?.id
  if (!branchId) {
    console.warn(`[stock-bridge] đơn ${raw.code} thiếu chi nhánh, bỏ replay ${step}`)
    return
  }
  const sign = step === 'create' ? -1 : 1
  for (const item of raw.items) {
    if (!store.drugs.some((d) => d.id === item.productId)) {
      console.warn(`[stock-bridge] thuốc ${item.productId} không có trong store mock, bỏ dòng đơn ${raw.code}`)
      continue
    }
    for (const b of item.batches ?? []) {
      const lot = resolveBeOrderLot(item.productId, b.batch)
      if (!lot) continue
      let qtyDelta = sign * Number(b.quantity)
      if (sign < 0) {
        // Trừ: chặn ở tồn mock hiện có của lô (không để âm).
        const available = onHandByLot(branchId, lot.id)
        qtyDelta = -Math.min(Number(b.quantity), available)
        if (qtyDelta !== -Number(b.quantity)) {
          console.warn(`[stock-bridge] ${raw.code}: lô ${lot.lotNumber} chỉ còn ${available}/${b.quantity} ở mock`)
        }
      }
      if (qtyDelta === 0) continue
      const res = recordMovement({
        branchId, drugId: item.productId, lotId: lot.id, type: step === 'void' ? 'return' : 'sale', qtyDelta,
        refType, refId: raw.id, createdBy: actorId,
      })
      if ('error' in res) console.warn(`[stock-bridge] ${res.error}`)
    }
  }
}
