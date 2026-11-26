import {
  DISPOSAL_CANCELLABLE_DQG,
  DQG_TX_STATUS_LABELS,
  type Disposal,
  type DisposalLine,
  type DisposalLineInput,
  type DisposalShortage,
  type DisposalStatus,
} from '@/api/contract'
import { formatLotNumber } from '@/lib/default-lot'
import { isUserActive } from '@/mocks/lib/user-view'
import { store } from '@/mocks/store'
import { getDrugCost } from './drug-cost'
import { onHandByLot, recordMovement } from './stock'

let lineSeq = 14000

export type DisposalFail = { code: string; error: string; details?: unknown }

/** Người xuất huỷ phải tồn tại và còn hoạt động. */
export function validateDisposalRefs(input: { issuerId: string }): DisposalFail | null {
  if (!store.users.some((u) => u.id === input.issuerId && isUserActive(u))) {
    return { code: 'ISSUER_NOT_FOUND', error: 'Người xuất huỷ không tồn tại hoặc đã bị khoá' }
  }
  return null
}

/**
 * Dựng dòng phiếu từ input: gộp lô trùng, lô phải có ở chi nhánh, SL ≤ tồn HIỆN TẠI.
 * KHÁC phiếu nội bộ: KHÔNG chặn lô hết hạn — huỷ thuốc hết hạn là việc chính của phiếu này.
 * Thuần: chỉ trả dòng, caller quyết định ghi. Thiếu tồn → gom MỌI lô thiếu vào một lỗi.
 */
export function buildDisposalLines(
  docId: string,
  branchId: string,
  inputs: DisposalLineInput[]
): { lines: DisposalLine[] } | DisposalFail {
  const merged = new Map<string, number>()
  for (const i of inputs) merged.set(i.lotId, (merged.get(i.lotId) ?? 0) + i.qty)

  const lines: DisposalLine[] = []
  const shortages: DisposalShortage[] = []
  for (const [lotId, qty] of merged) {
    const lot = store.lots.find((l) => l.id === lotId)
    const level = store.stockLevels.find((s) => s.branchId === branchId && s.lotId === lotId)
    if (!lot || !level) return { code: 'LOT_NOT_IN_BRANCH', error: 'Có lô không thuộc chi nhánh của phiếu' }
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
    lines.push({ id: `dpl-${++lineSeq}`, disposalId: docId, drugId: lot.drugId, lotId, qty, unitCost: null })
  }
  if (shortages.length) {
    const list = shortages.map((s) => `${s.drugName} lô ${s.lotNumber} (cần ${s.requested}, còn ${s.available})`)
    return { code: 'INSUFFICIENT_STOCK', error: `Không đủ tồn: ${list.join('; ')}`, details: shortages }
  }
  return { lines }
}

/**
 * Hoàn thành: kiểm lại TOÀN BỘ trên tồn hiện tại rồi mới ghi — thiếu một lô thì không trừ lô nào.
 * Chụp giá vốn bình quân tại thời điểm này vào từng dòng.
 */
export function completeDisposal(doc: Disposal, userId: string): { ok: true } | DisposalFail {
  if (doc.status !== 'draft') return { code: 'INVALID_STATUS', error: 'Chỉ hoàn thành được phiếu tạm' }
  const lines = store.disposalLines.filter((l) => l.disposalId === doc.id)
  if (lines.length === 0) return { code: 'EMPTY_DOC', error: 'Phiếu chưa có hàng nào' }

  // --- Vòng 1: kiểm, chưa ghi ---
  const check = buildDisposalLines(doc.id, doc.branchId, lines.map((l) => ({ lotId: l.lotId, qty: l.qty })))
  if ('code' in check) return check

  // --- Vòng 2: ghi (recordMovement là nơi duy nhất sửa tồn) ---
  for (const l of lines) {
    l.unitCost = getDrugCost(doc.branchId, l.drugId)?.avgCost ?? 0
    const mv = recordMovement({
      branchId: doc.branchId, drugId: l.drugId, lotId: l.lotId, type: 'disposal',
      qtyDelta: -l.qty, refType: 'disposal', refId: doc.id, createdBy: userId,
    })
    if ('error' in mv) return { code: 'MOVEMENT_FAILED', error: mv.error }
  }
  doc.status = 'completed'
  doc.completedBy = userId
  doc.completedAt = new Date().toISOString()
  return { ok: true }
}

/** Giao dịch DQG của phiếu (nếu đã xếp hàng đợi lúc Hoàn thành). Id `dp-…` không trùng hoá đơn / `iu-…`. */
export const dqgTxOfDisposal = (docId: string) =>
  store.dqgTransactions.find((t) => t.docType === 'stock_out' && t.docId === docId)

/**
 * Huỷ. Phiếu tạm: chỉ đổi trạng thái. Phiếu Hoàn thành: chỉ khi DQG chưa ghi nhận
 * → hoàn tồn đúng lô, giao dịch → `skipped`. Không xoá giao dịch: id `dqgtx-N` sinh theo độ dài mảng.
 */
export function cancelDisposal(doc: Disposal, userId: string): { ok: true; from: DisposalStatus } | DisposalFail {
  const from = doc.status
  if (from === 'cancelled') return { code: 'INVALID_STATUS', error: 'Phiếu đã huỷ' }
  if (from === 'completed') {
    const tx = dqgTxOfDisposal(doc.id)
    if (tx && !DISPOSAL_CANCELLABLE_DQG.includes(tx.status)) {
      return {
        code: 'DQG_ALREADY_SENT',
        error: `Phiếu đã gửi CSDL Dược Quốc gia (${DQG_TX_STATUS_LABELS[tx.status]}). Hãy huỷ phiếu trên cổng DQG; phần mềm không huỷ được.`,
      }
    }
    for (const l of store.disposalLines.filter((x) => x.disposalId === doc.id)) {
      const mv = recordMovement({
        branchId: doc.branchId, drugId: l.drugId, lotId: l.lotId, type: 'disposal',
        // DƯƠNG: hoàn đúng lô đã huỷ.
        qtyDelta: l.qty, refType: 'disposal_cancel', refId: doc.id, createdBy: userId,
      })
      if ('error' in mv) return { code: 'MOVEMENT_FAILED', error: mv.error }
    }
    if (tx) {
      tx.status = 'skipped'
      tx.messages = ['Phiếu đã huỷ trên phần mềm — không gửi lên CSDL Dược Quốc gia']
    }
  }
  doc.status = 'cancelled'
  doc.cancelledBy = userId
  doc.cancelledAt = new Date().toISOString()
  return { ok: true, from }
}
