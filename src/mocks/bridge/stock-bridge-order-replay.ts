import type { BeOrderDetail } from '@/api/adapters/be-order-adapter'
import { isRealDomain } from '@/api/real-domains'
import { onHandByLot, recordMovement } from '@/mocks/domain/stock'
import { store } from '@/mocks/store'
import { copyBeOrderToStore, resolveBeOrderLot } from './sales-order-bridge-copy'

const HOLD_REF = 'be-order-hold'
const RELEASE_REF = 'be-order-release'
const VOID_REF = 'be-order-void'
/** Thay dòng đơn PENDING: nhả phần mock đang giữ của đơn + giữ lại theo lô mới (cùng refId = id đơn). */
const REPLACE_REF = 'be-order-replace'

/** Đơn này đã có movement `refType` chưa — chống áp trùng (mutation retry / replay 2 lần). */
const hasMovement = (refType: string, refId: string) =>
  store.stockMovements.some((m) => m.refType === refType && m.refId === refId)

/**
 * Replay đơn bán BE vào store mock (đợt 7, design Phần D). Tồn mock = `available` BE nên bám biến động available:
 * - `create`: BE giữ hàng → trừ mock theo `batches` của đơn (refType `be-order-hold`).
 * - `replace`: BE nhả rồi giữ lại theo dòng mới → hoàn phần mock đang giữ của đơn, trừ theo `batches` mới
 *   (refType `be-order-replace`). Không chống trùng theo refId: chạy lại với cùng đơn cho cùng kết quả.
 * - `pay`: tồn không đổi (BE trừ onHand và nhả giữ cùng lúc) → chỉ ghi bản sao hoá đơn.
 * - `cancel`: nhả giữ → hoàn lại (refType `be-order-release`); đúng cả khi đơn tạo trước F5 (lúc nạp available đã trừ phần giữ).
 * - `void`: huỷ hoá đơn đã thu → hàng về đúng lô (refType `be-order-void`), bản sao hoá đơn chuyển 'voided'.
 * Lỗi từng dòng chỉ `console.warn` — BE đã ghi xong. No-op khi cầu nối kho không bật (`goods-receipt` không thật).
 */
export function applyBeOrderToStore(
  raw: BeOrderDetail,
  step: 'create' | 'replace' | 'pay' | 'cancel' | 'void',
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
  const branchId = raw.branchId ?? raw.branch?.id
  if (!branchId) {
    console.warn(`[stock-bridge] đơn ${raw.code} thiếu chi nhánh, bỏ replay ${step}`)
    return
  }
  if (step === 'replace') {
    releaseMockHold(raw.id, actorId)
    applyBatches(raw, branchId, -1, REPLACE_REF, actorId)
    return
  }
  const refType = step === 'create' ? HOLD_REF : step === 'void' ? VOID_REF : RELEASE_REF
  if (hasMovement(refType, raw.id)) return
  applyBatches(raw, branchId, step === 'create' ? -1 : 1, refType, actorId, step === 'void' ? 'return' : 'sale')
}

/** Hoàn toàn bộ phần mock đang giữ cho đơn (tổng movement giữ/thay dòng theo lô) — trước khi giữ lại theo dòng mới. */
function releaseMockHold(orderId: string, actorId: string) {
  const held = new Map<string, { branchId: string; drugId: string; lotId: string; qty: number }>()
  for (const m of store.stockMovements) {
    if (m.refId !== orderId || (m.refType !== HOLD_REF && m.refType !== REPLACE_REF)) continue
    const key = `${m.branchId}|${m.lotId}`
    const cur = held.get(key) ?? { branchId: m.branchId, drugId: m.drugId, lotId: m.lotId, qty: 0 }
    cur.qty += m.qtyDelta
    held.set(key, cur)
  }
  for (const h of held.values()) {
    if (h.qty >= 0) continue
    const res = recordMovement({
      branchId: h.branchId, drugId: h.drugId, lotId: h.lotId, type: 'sale', qtyDelta: -h.qty,
      refType: REPLACE_REF, refId: orderId, createdBy: actorId,
    })
    if ('error' in res) console.warn(`[stock-bridge] ${res.error}`)
  }
}

/** Ghi movement theo `batches` của từng dòng đơn. Trừ (sign < 0) thì chặn ở tồn mock hiện có của lô (không để âm). */
function applyBatches(
  raw: BeOrderDetail,
  branchId: string,
  sign: 1 | -1,
  refType: string,
  actorId: string,
  type: 'sale' | 'return' = 'sale'
) {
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
        const available = onHandByLot(branchId, lot.id)
        qtyDelta = -Math.min(Number(b.quantity), available)
        if (qtyDelta !== -Number(b.quantity)) {
          console.warn(`[stock-bridge] ${raw.code}: lô ${lot.lotNumber} chỉ còn ${available}/${b.quantity} ở mock`)
        }
      }
      if (qtyDelta === 0) continue
      const res = recordMovement({
        branchId, drugId: item.productId, lotId: lot.id, type, qtyDelta, refType, refId: raw.id, createdBy: actorId,
      })
      if ('error' in res) console.warn(`[stock-bridge] ${res.error}`)
    }
  }
}
