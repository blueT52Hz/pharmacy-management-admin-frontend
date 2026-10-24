import {
  INTERNAL_USE_CANCELLABLE_DQG,
  DQG_TX_STATUS_LABELS,
  type InternalUse,
  type InternalUseLine,
  type InternalUseLineInput,
  type InternalUseShortage,
  type InternalUseStatus,
} from '@/api/contract'
import { formatLotNumber } from '@/lib/default-lot'
import { isExpired } from '@/lib/expiry'
import { isUserActive } from '@/mocks/lib/user-view'
import { store } from '@/mocks/store'
import { getDrugCost } from './drug-cost'
import { onHandByLot, recordMovement } from './stock'

let lineSeq = 12000

export type InternalUseFail = { code: string; error: string; details?: unknown }

/** Loại xuất / người xuất / người nhận phải tồn tại (người phải còn hoạt động). */
export function validateInternalUseRefs(input: { typeId?: string; issuerId: string; receiverId?: string }): InternalUseFail | null {
  if (input.typeId && !store.internalUseTypes.some((t) => t.id === input.typeId)) {
    return { code: 'TYPE_NOT_FOUND', error: 'Loại xuất không tồn tại' }
  }
  const active = (id: string) => store.users.some((u) => u.id === id && isUserActive(u))
  if (!active(input.issuerId)) return { code: 'ISSUER_NOT_FOUND', error: 'Người xuất không tồn tại hoặc đã bị khoá' }
  if (input.receiverId && !active(input.receiverId)) {
    return { code: 'RECEIVER_NOT_FOUND', error: 'Người nhận không tồn tại hoặc đã bị khoá' }
  }
  return null
}

/**
 * Dựng dòng phiếu từ input: gộp lô trùng, lô phải có ở chi nhánh, còn hạn, SL ≤ tồn HIỆN TẠI.
 * Thuần: chỉ trả dòng, caller quyết định ghi. Thiếu tồn → gom MỌI lô thiếu vào một lỗi.
 */
export function buildInternalUseLines(
  docId: string,
  branchId: string,
  inputs: InternalUseLineInput[]
): { lines: InternalUseLine[] } | InternalUseFail {
  const merged = new Map<string, number>()
  for (const i of inputs) merged.set(i.lotId, (merged.get(i.lotId) ?? 0) + i.qty)

  const lines: InternalUseLine[] = []
  const shortages: InternalUseShortage[] = []
  for (const [lotId, qty] of merged) {
    const lot = store.lots.find((l) => l.id === lotId)
    const level = store.stockLevels.find((s) => s.branchId === branchId && s.lotId === lotId)
    if (!lot || !level) return { code: 'LOT_NOT_IN_BRANCH', error: 'Có lô không thuộc chi nhánh của phiếu' }
    if (isExpired(lot.expDate)) {
      return { code: 'LOT_EXPIRED', error: `Lô ${formatLotNumber(lot.lotNumber)} đã hết hạn, không xuất dùng được` }
    }
    const available = onHandByLot(branchId, lotId)
    if (qty > available) {
      shortages.push({
        lotId,
        lotNumber: formatLotNumber(lot.lotNumber),
        drugName: store.drugs.find((d) => d.id === lot.drugId)?.name ?? lot.drugId,
        requested: qty,
        available,
      })
    }
    lines.push({ id: `iul-${++lineSeq}`, internalUseId: docId, drugId: lot.drugId, lotId, qty, unitCost: null })
  }
  if (shortages.length) {
    const list = shortages.map((s) => `${s.drugName} lô ${s.lotNumber} (cần ${s.requested}, còn ${s.available})`)
    return { code: 'INSUFFICIENT_STOCK', error: `Không đủ tồn: ${list.join('; ')}`, details: shortages }
  }
  return { lines }
}

/**
 * Hoàn thành: kiểm lại TOÀN BỘ trên tồn hiện tại (có thể đã bán từ lúc lưu tạm) rồi mới ghi —
 * thiếu một lô thì không trừ lô nào. Chụp giá vốn bình quân tại thời điểm này vào từng dòng.
 */
export function completeInternalUse(doc: InternalUse, userId: string): { ok: true } | InternalUseFail {
  if (doc.status !== 'draft') return { code: 'INVALID_STATUS', error: 'Chỉ hoàn thành được phiếu tạm' }
  if (!doc.typeId) return { code: 'TYPE_REQUIRED', error: 'Chọn loại xuất trước khi hoàn thành' }
  const lines = store.internalUseLines.filter((l) => l.internalUseId === doc.id)
  if (lines.length === 0) return { code: 'EMPTY_DOC', error: 'Phiếu chưa có hàng nào' }

  // --- Vòng 1: kiểm, chưa ghi ---
  const check = buildInternalUseLines(doc.id, doc.branchId, lines.map((l) => ({ lotId: l.lotId, qty: l.qty })))
  if ('code' in check) return check

  // --- Vòng 2: ghi (recordMovement là nơi duy nhất sửa tồn) ---
  for (const l of lines) {
    l.unitCost = getDrugCost(doc.branchId, l.drugId)?.avgCost ?? 0
    const mv = recordMovement({
      branchId: doc.branchId, drugId: l.drugId, lotId: l.lotId, type: 'internal_use',
      qtyDelta: -l.qty, refType: 'internal_use', refId: doc.id, createdBy: userId,
    })
    if ('error' in mv) return { code: 'MOVEMENT_FAILED', error: mv.error }
  }
  doc.status = 'completed'
  doc.completedBy = userId
  doc.completedAt = new Date().toISOString()
  return { ok: true }
}

/** Giao dịch DQG của phiếu (nếu đã xếp hàng đợi lúc Hoàn thành). */
export const dqgTxOfInternalUse = (docId: string) =>
  store.dqgTransactions.find((t) => t.docType === 'stock_out' && t.docId === docId)

/**
 * Hủy. Phiếu tạm: chỉ đổi trạng thái. Phiếu Hoàn thành: chỉ khi DQG chưa ghi nhận
 * (không có giao dịch hoặc not_sent/skipped/rejected) → hoàn tồn đúng lô, giao dịch → `skipped`
 * để không ai gửi nữa. Không xoá giao dịch: id `dqgtx-N` sinh theo độ dài mảng, xoá sẽ trùng id.
 */
export function cancelInternalUse(doc: InternalUse, userId: string): { ok: true; from: InternalUseStatus } | InternalUseFail {
  const from = doc.status
  if (from === 'cancelled') return { code: 'INVALID_STATUS', error: 'Phiếu đã hủy' }
  if (from === 'completed') {
    const tx = dqgTxOfInternalUse(doc.id)
    if (tx && !INTERNAL_USE_CANCELLABLE_DQG.includes(tx.status)) {
      return {
        code: 'DQG_ALREADY_SENT',
        error: `Phiếu đã gửi CSDL Dược Quốc gia (${DQG_TX_STATUS_LABELS[tx.status]}). Hãy hủy phiếu trên cổng DQG; phần mềm không hủy được.`,
      }
    }
    for (const l of store.internalUseLines.filter((x) => x.internalUseId === doc.id)) {
      const mv = recordMovement({
        branchId: doc.branchId, drugId: l.drugId, lotId: l.lotId, type: 'internal_use',
        // DƯƠNG: hoàn đúng lô đã xuất.
        qtyDelta: l.qty, refType: 'internal_use_cancel', refId: doc.id, createdBy: userId,
      })
      if ('error' in mv) return { code: 'MOVEMENT_FAILED', error: mv.error }
    }
    if (tx) {
      tx.status = 'skipped'
      tx.messages = ['Phiếu đã hủy trên phần mềm — không gửi lên CSDL Dược Quốc gia']
    }
  }
  doc.status = 'cancelled'
  doc.cancelledBy = userId
  doc.cancelledAt = new Date().toISOString()
  return { ok: true, from }
}
