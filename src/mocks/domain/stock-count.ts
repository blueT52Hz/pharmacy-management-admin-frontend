import type {
  CountCompletionWarning,
  StockCount,
  StockCountLine,
} from '@/api/contract'
import { store } from '@/mocks/store'
import { onHandByLot, recordMovement } from './stock'

let lineSeq = 11000

export interface CountScopeFilter {
  scope: 'all' | 'category' | 'drugs'
  categoryIds?: string[]
  drugIds?: string[]
}

function drugInScope(filter: CountScopeFilter, drugId: string): boolean {
  if (filter.scope === 'all') return true
  if (filter.scope === 'drugs') return filter.drugIds?.includes(drugId) ?? false
  const drug = store.drugs.find((d) => d.id === drugId)
  return drug ? (filter.categoryIds?.includes(drug.categoryId) ?? false) : false
}

/**
 * Chụp các dòng cần kiểm: mỗi (lô, chi nhánh) còn tồn > 0 là một dòng.
 * Lô tồn 0 không đưa vào — không có gì để đếm.
 */
export function buildCountLines(
  countId: string,
  branchId: string,
  filter: CountScopeFilter
): StockCountLine[] {
  return store.stockLevels
    .filter((s) => s.branchId === branchId && s.qtyOnHand > 0 && drugInScope(filter, s.drugId))
    .map((s) => ({
      id: `scl-${++lineSeq}`,
      countId,
      drugId: s.drugId,
      lotId: s.lotId,
      // CHỤP tồn tại thời điểm này. Giá trị này KHÔNG được cập nhật về sau.
      systemQty: s.qtyOnHand,
      countedQty: null,
      reason: undefined,
    }))
}

/**
 * Tính cảnh báo trước khi hoàn tất: lô mới xuất hiện, và lô có tồn đã đổi
 * so với lúc chụp (do bán/nhập/chuyển trong lúc đang đếm).
 */
export function computeCountWarnings(countId: string): CountCompletionWarning {
  const count = store.stockCounts.find((c) => c.id === countId)
  if (!count) return { newLots: [], movedLots: [] }

  const lines = store.stockCountLines.filter((l) => l.countId === countId)
  const countedLotIds = new Set(lines.map((l) => l.lotId))
  const drugName = (id: string) =>
    store.drugs.find((d) => d.id === id)?.name ?? '?'
  const lotNumber = (id: string) =>
    store.lots.find((l) => l.id === id)?.lotNumber ?? '?'

  // Lô có tồn ở chi nhánh nhưng không nằm trong phiếu → xuất hiện sau khi chụp.
  // Chỉ xét trong phạm vi phiếu (thuốc đã có dòng, hoặc theo scope) để không
  // báo oan các lô ngoài phạm vi kiểm theo nhóm/chọn thuốc.
  const newLots = store.stockLevels
    .filter(
      (s) =>
        s.branchId === count.branchId &&
        s.qtyOnHand > 0 &&
        !countedLotIds.has(s.lotId) &&
        drugInScope(count, s.drugId)
    )
    .map((s) => ({
      lotId: s.lotId,
      lotNumber: lotNumber(s.lotId),
      drugName: drugName(s.drugId),
      qtyOnHand: s.qtyOnHand,
    }))

  const movedLots = lines
    .map((l) => ({
      lotId: l.lotId,
      lotNumber: lotNumber(l.lotId),
      drugName: drugName(l.drugId),
      systemQtyAtSnapshot: l.systemQty,
      systemQtyNow: onHandByLot(count.branchId, l.lotId),
    }))
    .filter((x) => x.systemQtyAtSnapshot !== x.systemQtyNow)

  return { newLots, movedLots }
}
/**
 * Hoàn tất kiểm kê.
 *
 * ĐIỂM DỄ SAI NHẤT CỦA PLAN NÀY: điều chỉnh là
 *     delta = countedQty - systemQty(snapshot)
 * áp vào tồn HIỆN TẠI. KHÔNG gán cứng tồn = countedQty.
 *
 * Vì sao: 9h đếm được 100, hệ thống ghi 105 (lệch -5 do mất hàng).
 * 10h bán 5 → thực tế còn 95, hệ thống ghi 100.
 * 11h hoàn tất phiếu.
 *   - Gán cứng = 100 → SAI, xoá mất 5 cái đã bán.
 *   - Áp delta = 100 - 105 = -5 vào tồn hiện tại 100 → 95. ĐÚNG.
 * Phiếu kiểm kê xác lập sự thật ở THỜI ĐIỂM ĐẾM; mọi giao dịch sau đó là thật
 * và phải được giữ.
 */
export function completeStockCount(
  countId: string,
  userId: string
): { ok: true; count: StockCount } | { code: string; error: string } {
  const count = store.stockCounts.find((c) => c.id === countId)
  if (!count) return { code: 'NOT_FOUND', error: 'Không tìm thấy phiếu kiểm kê' }

  if (count.status !== 'counting') {
    return {
      code: 'INVALID_STATUS',
      error: `Phiếu đang ở trạng thái "${count.status}", chỉ hoàn tất được phiếu đang kiểm`,
    }
  }

  const lines = store.stockCountLines.filter((l) => l.countId === countId)
  if (lines.length === 0) {
    return { code: 'EMPTY_COUNT', error: 'Phiếu không có dòng nào' }
  }

  // --- Vòng 1: kiểm toàn bộ, chưa ghi gì ---
  for (const line of lines) {
    if (line.countedQty === null) {
      return {
        code: 'INCOMPLETE_COUNT',
        error: 'Còn dòng chưa nhập số đếm. Phải đếm hết mới hoàn tất được.',
      }
    }
    const delta = line.countedQty - line.systemQty
    const lot = store.lots.find((l) => l.id === line.lotId)
    if (delta !== 0 && !line.reason?.trim()) {
      return {
        code: 'REASON_REQUIRED',
        error: `Lô ${lot?.lotNumber ?? line.lotId} lệch ${delta > 0 ? '+' : ''}${delta}, phải nhập lý do`,
      }
    }
    // Điều chỉnh không được làm tồn âm.
    const current = onHandByLot(count.branchId, line.lotId)
    if (current + delta < 0) {
      return {
        code: 'WOULD_GO_NEGATIVE',
        error: `Lô ${lot?.lotNumber ?? line.lotId}: điều chỉnh ${delta} làm tồn âm (hiện ${current})`,
      }
    }
  }

  // --- Vòng 2: ghi (recordMovement là nơi duy nhất sửa tồn) ---
  for (const line of lines) {
    const delta = line.countedQty! - line.systemQty
    if (delta === 0) continue

    const mv = recordMovement({
      branchId: count.branchId,
      drugId: line.drugId,
      lotId: line.lotId,
      type: 'adjustment',
      qtyDelta: delta,
      refType: 'stock_count',
      refId: count.id,
      createdBy: userId,
    })
    if ('error' in mv) return { code: 'MOVEMENT_FAILED', error: mv.error }
  }

  count.status = 'completed'
  count.completedBy = userId
  count.completedAt = new Date().toISOString()
  return { ok: true, count }
}
