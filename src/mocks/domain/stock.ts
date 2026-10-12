import type {
  Lot, StockLevel, StockMovement, StockMovementType,
} from '@/api/contract'
import { store } from '@/mocks/store'

let lotSeq = 5000
let movementSeq = 7000

/**
 * Tìm lô theo (drugId, lotNumber). Nếu đã có mà hạn dùng khác thì trả lỗi —
 * một số lô chỉ được có một hạn dùng, nếu không tồn kho sẽ có hai sự thật.
 */
export function findOrCreateLot(input: {
  drugId: string
  lotNumber: string
  mfgDate: string
  expDate: string
}): Lot | { error: string } {
  const existing = store.lots.find(
    (l) => l.drugId === input.drugId && l.lotNumber === input.lotNumber
  )

  if (existing) {
    if (existing.expDate !== input.expDate) {
      return {
        error: `Lô ${input.lotNumber} đã tồn tại với hạn dùng ${existing.expDate}, không thể nhập cùng số lô với hạn dùng khác`,
      }
    }
    return existing
  }

  const lot: Lot = { ...input, id: `lot-${++lotSeq}`, isDefault: false }
  store.lots.push(lot)
  return lot
}

/** Tồn hiện tại của một lô tại một chi nhánh. */
export function onHandByLot(branchId: string, lotId: string): number {
  return (
    store.stockLevels.find((s) => s.branchId === branchId && s.lotId === lotId)
      ?.qtyOnHand ?? 0
  )
}

/** Tổng tồn của một thuốc tại một chi nhánh, cộng mọi lô. */
export function onHandByDrug(branchId: string, drugId: string): number {
  return store.stockLevels
    .filter((s) => s.branchId === branchId && s.drugId === drugId)
    .reduce((sum, s) => sum + s.qtyOnHand, 0)
}

/** Thuốc đã từng có biến động kho chưa — dùng để chặn đổi đơn vị gốc. */
export const hasAnyMovement = (drugId: string) =>
  store.stockMovements.some((m) => m.drugId === drugId)

/**
 * ĐIỂM DUY NHẤT thay đổi tồn kho. Ghi vào sổ movement rồi cập nhật bảng
 * tổng hợp StockLevel trong cùng một lượt — không chỗ nào khác được sửa
 * StockLevel, nếu không hai bảng sẽ lệch nhau mà không ai biết.
 *
 * Trả về movement đã ghi, hoặc { error } nếu làm tồn âm.
 */
export function recordMovement(input: {
  branchId: string
  drugId: string
  lotId: string
  type: StockMovementType
  qtyDelta: number
  refType: string
  refId: string
  createdBy: string
  occurredAt?: string
}): StockMovement | { error: string } {
  const current = onHandByLot(input.branchId, input.lotId)
  const next = current + input.qtyDelta

  if (next < 0) {
    return {
      error: `Không đủ tồn: lô còn ${current}, cần ${Math.abs(input.qtyDelta)}`,
    }
  }

  const movement: StockMovement = {
    ...input,
    id: `mv-${++movementSeq}`,
    occurredAt: input.occurredAt ?? new Date().toISOString(),
  }
  store.stockMovements.push(movement)

  const level = store.stockLevels.find(
    (s) => s.branchId === input.branchId && s.lotId === input.lotId
  )
  if (level) {
    level.qtyOnHand = next
  } else {
    const fresh: StockLevel = {
      branchId: input.branchId,
      lotId: input.lotId,
      drugId: input.drugId,
      qtyOnHand: next,
    }
    store.stockLevels.push(fresh)
  }

  return movement
}
