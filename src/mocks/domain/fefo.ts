import type { Lot } from '@/api/contract'
import { isExpired } from '@/lib/expiry'
import { store } from '@/mocks/store'

export interface FefoAllocation {
  lotId: string
  lotNumber: string
  expDate: string
  qtyInBase: number
}

export interface FefoResult {
  allocations: FefoAllocation[]
  availableQty: number
  /** Số còn thiếu. 0 nghĩa là đủ. */
  shortfall: number
}

/** lotId -> số lượng đã được dòng trước trong CÙNG hoá đơn tạm giữ (chưa ghi store). */
export type ReservedByLot = Map<string, number>

/** Cộng các phân bổ vừa tính vào bảng tạm giữ, để dòng sau thấy tồn còn lại. */
export function reserveAllocations(
  reserved: ReservedByLot,
  allocations: FefoAllocation[]
): void {
  for (const a of allocations) {
    reserved.set(a.lotId, (reserved.get(a.lotId) ?? 0) + a.qtyInBase)
  }
}

/**
 * Thời điểm lô này vào kho chi nhánh — dùng để phá hoà khi hai lô cùng HSD.
 * Lấy từ movement 'receipt' sớm nhất của (branchId, lotId). Đây là FIFO thật,
 * và không cần thêm trường createdAt vào Lot.
 */
function firstReceiptAt(branchId: string, lotId: string): string {
  const times = store.stockMovements
    .filter(
      (m) => m.branchId === branchId && m.lotId === lotId && m.type === 'receipt'
    )
    .map((m) => m.occurredAt)
    .sort()
  return times[0] ?? '9999-12-31T00:00:00.000Z'
}

/**
 * Sắp xếp lô để xuất: HSD sớm nhất trước (FEFO). Cùng HSD thì lô vào kho
 * trước ra trước (FIFO). Cùng cả hai thì theo số lô cho kết quả tiền định.
 */
export function sortLotsForIssue(branchId: string, lots: Lot[]): Lot[] {
  return [...lots].sort((a, b) => {
    if (a.expDate !== b.expDate) return a.expDate < b.expDate ? -1 : 1
    const ra = firstReceiptAt(branchId, a.id)
    const rb = firstReceiptAt(branchId, b.id)
    if (ra !== rb) return ra < rb ? -1 : 1
    return a.lotNumber < b.lotNumber ? -1 : 1
  })
}

/**
 * Phân bổ `needBase` đơn vị gốc của một thuốc tại một chi nhánh theo FEFO.
 *
 * KHÔNG ghi gì vào store — chỉ tính. Caller quyết định có ghi hay không.
 * Lô đã hết hạn bị LOẠI HOÀN TOÀN, không bao giờ được phân bổ.
 *
 * `reserved` (tuỳ chọn): lượng đã được các dòng trước trong cùng hoá đơn lấy
 * mà chưa ghi store. Cần khi một thuốc xuất hiện ở hai dòng (hai đơn vị khác
 * nhau) — nếu không, mỗi dòng đều thấy đủ tồn mà tổng thì vượt.
 */
export function allocateFefo(
  branchId: string,
  drugId: string,
  needBase: number,
  reserved?: ReservedByLot
): FefoResult {
  const levels = store.stockLevels.filter(
    (s) => s.branchId === branchId && s.drugId === drugId && s.qtyOnHand > 0
  )

  const usable = levels
    .map((level) => ({
      level,
      lot: store.lots.find((l) => l.id === level.lotId),
      // Tồn thực dùng được = tồn sổ trừ phần dòng trước đã tạm giữ.
      free: level.qtyOnHand - (reserved?.get(level.lotId) ?? 0),
    }))
    .filter(
      (x): x is { level: typeof levels[number]; lot: Lot; free: number } =>
        // Bỏ lô không tìm thấy (dữ liệu hỏng) và lô ĐÃ HẾT HẠN.
        // Đây là dòng quan trọng nhất của plan — bỏ nó là bán thuốc quá hạn.
        Boolean(x.lot) && !isExpired(x.lot!.expDate) && x.free > 0
    )

  const availableQty = usable.reduce((sum, x) => sum + x.free, 0)

  const sortedLots = sortLotsForIssue(
    branchId,
    usable.map((x) => x.lot)
  )

  const allocations: FefoAllocation[] = []
  let remaining = needBase

  for (const lot of sortedLots) {
    if (remaining <= 0) break
    const onHand = usable.find((x) => x.lot.id === lot.id)?.free ?? 0
    const take = Math.min(onHand, remaining)
    if (take > 0) {
      allocations.push({
        lotId: lot.id,
        lotNumber: lot.lotNumber,
        expDate: lot.expDate,
        qtyInBase: take,
      })
      remaining -= take
    }
  }

  return {
    // Không đủ thì trả rỗng, KHÔNG phân bổ một phần.
    allocations: remaining > 0 ? [] : allocations,
    availableQty,
    shortfall: Math.max(0, remaining),
  }
}
