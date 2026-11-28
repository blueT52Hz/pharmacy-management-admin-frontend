import type {
  CountCompletionWarning,
  CountLineInput,
  StockCount,
  StockCountLine,
} from '@/api/contract'
import { store } from '@/mocks/store'
import { onHandByLot, recordMovement } from './stock'

let lineSeq = 11000

/**
 * Chụp các dòng cần kiểm cho các thuốc vừa thêm vào phiếu: mỗi (lô, chi nhánh)
 * còn tồn > 0 là một dòng. Thuốc không còn lô tồn → NO_STOCK (không có gì để đếm).
 * Thuần: chỉ trả dòng, caller quyết định ghi vào store.
 */
export function buildCountLinesForDrugs(
  countId: string,
  branchId: string,
  drugIds: string[]
): { lines: StockCountLine[] } | { code: 'NO_STOCK'; error: string } {
  const lines: StockCountLine[] = []
  for (const drugId of drugIds) {
    const levels = store.stockLevels.filter(
      (s) => s.branchId === branchId && s.drugId === drugId && s.qtyOnHand > 0
    )
    if (levels.length === 0) {
      const name = store.drugs.find((d) => d.id === drugId)?.name ?? drugId
      return { code: 'NO_STOCK', error: `${name} không còn lô tồn ở chi nhánh` }
    }
    for (const s of levels) {
      lines.push({
        id: `scl-${++lineSeq}`,
        countId,
        drugId,
        lotId: s.lotId,
        // CHỤP tồn tại thời điểm này. Giá trị này KHÔNG được cập nhật về sau.
        systemQty: s.qtyOnHand,
        countedQty: null,
        reason: undefined,
      })
    }
  }
  return { lines }
}

/**
 * Ghi số đếm theo lotId vào các dòng `lines` (đã là dòng của phiếu).
 * Kiểm hết trước khi ghi: một lô lạ thì không ghi dòng nào.
 */
export function applyCountLineInputs(
  lines: StockCountLine[],
  inputs: CountLineInput[]
): { ok: true } | { code: 'LOT_NOT_IN_COUNT'; error: string } {
  for (const u of inputs) {
    if (!lines.some((l) => l.lotId === u.lotId)) {
      return { code: 'LOT_NOT_IN_COUNT', error: 'Có lô không thuộc phiếu kiểm kho này' }
    }
  }
  for (const u of inputs) {
    const line = lines.find((l) => l.lotId === u.lotId)!
    line.countedQty = u.countedQty
    // Lý do chỉ có nghĩa khi lệch.
    const hasDiff = u.countedQty !== null && u.countedQty !== line.systemQty
    line.reason = hasDiff ? u.reason?.trim() || undefined : undefined
  }
  return { ok: true }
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
  const drugIdsInCount = new Set(lines.map((l) => l.drugId))
  const drugName = (id: string) =>
    store.drugs.find((d) => d.id === id)?.name ?? '?'
  const lotNumber = (id: string) =>
    store.lots.find((l) => l.id === id)?.lotNumber ?? '?'

  // Lô có tồn ở chi nhánh nhưng không nằm trong phiếu → xuất hiện sau khi chụp.
  // Chỉ xét các thuốc đang có trong phiếu để không báo oan thuốc không kiểm.
  const newLots = store.stockLevels
    .filter(
      (s) =>
        s.branchId === count.branchId &&
        s.qtyOnHand > 0 &&
        !countedLotIds.has(s.lotId) &&
        drugIdsInCount.has(s.drugId)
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

  if (count.status !== 'draft') {
    return {
      code: 'INVALID_STATUS',
      error: 'Chỉ hoàn thành được phiếu tạm (phiếu đã cân bằng kho hoặc đã huỷ)',
    }
  }

  const lines = store.stockCountLines.filter((l) => l.countId === countId)
  if (lines.length === 0) {
    return { code: 'EMPTY_COUNT', error: 'Phiếu không có dòng nào' }
  }

  // --- Vòng 1: kiểm toàn bộ, chưa ghi gì ---
  for (const line of lines) {
    // Lô tồn sổ sách 0 để trống = thực tế 0 (không chênh), như editor — không chặn hoàn tất.
    if (line.countedQty === null && line.systemQty === 0) continue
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
    if (line.countedQty === null) continue
    const delta = line.countedQty - line.systemQty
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
