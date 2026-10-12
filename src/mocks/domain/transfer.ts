import type { StockTransfer, TransferStatus } from '@/api/contract'
import { store } from '@/mocks/store'
import { getDrugCost, applyPurchaseCost } from './drug-cost'
import { onHandByDrug, recordMovement } from './stock'

export type TransferResult =
  | { ok: true; transfer: StockTransfer }
  | { code: string; error: string }

type TransferAction = 'submit' | 'approve' | 'reject' | 'receive' | 'cancel'

/** Chuyển tiếp hợp lệ. Mọi hàm phải kiểm bằng bảng này, không tự đoán. */
const ALLOWED: Record<TransferAction, TransferStatus[]> = {
  submit: ['draft'],
  approve: ['pending'],
  reject: ['pending'],
  receive: ['in_transit'],
  cancel: ['draft', 'in_transit'],
}

function guard(
  transferId: string,
  action: TransferAction
): { transfer: StockTransfer } | { code: string; error: string } {
  const transfer = store.stockTransfers.find((t) => t.id === transferId)
  if (!transfer) return { code: 'NOT_FOUND', error: 'Không tìm thấy phiếu điều chuyển' }

  if (!ALLOWED[action].includes(transfer.status)) {
    return {
      code: 'INVALID_TRANSITION',
      error: `Không thể thực hiện "${action}" khi phiếu đang ở trạng thái "${transfer.status}"`,
    }
  }
  return { transfer }
}

const linesOf = (transferId: string) =>
  store.stockTransferLines.filter((l) => l.transferId === transferId)

export function submitTransfer(transferId: string): TransferResult {
  const g = guard(transferId, 'submit')
  if ('error' in g) return g
  if (linesOf(transferId).length === 0) {
    return { code: 'EMPTY_TRANSFER', error: 'Phiếu không có dòng nào' }
  }
  g.transfer.status = 'pending'
  return { ok: true, transfer: g.transfer }
}

export function rejectTransfer(transferId: string): TransferResult {
  const g = guard(transferId, 'reject')
  if ('error' in g) return g
  // Trả về nháp để người tạo sửa, không huỷ hẳn.
  g.transfer.status = 'draft'
  return { ok: true, transfer: g.transfer }
}

/**
 * Duyệt phiếu: TRỪ tồn chi nhánh gửi, hàng vào trạng thái đi đường.
 * Hai vòng: kiểm toàn bộ trước, ghi sau — nếu dòng 3 thiếu tồn mà dòng 1-2 đã
 * trừ thì phiếu vẫn pending nhưng kho gửi đã giảm, duyệt lại sẽ trừ lần nữa.
 */
export function approveTransfer(transferId: string, userId: string): TransferResult {
  const g = guard(transferId, 'approve')
  if ('error' in g) return g
  const transfer = g.transfer
  const lines = linesOf(transferId)

  // --- Vòng 1: kiểm ---
  const reserved = new Map<string, number>()
  for (const line of lines) {
    const level = store.stockLevels.find(
      (s) => s.branchId === transfer.fromBranchId && s.lotId === line.lotId
    )
    const onHand = level?.qtyOnHand ?? 0
    const alreadyTaken = reserved.get(line.lotId) ?? 0
    if (onHand - alreadyTaken < line.qtyInBase) {
      const lot = store.lots.find((l) => l.id === line.lotId)
      return {
        code: 'INSUFFICIENT_STOCK',
        error: `Lô ${lot?.lotNumber ?? line.lotId}: cần ${line.qtyInBase}, chỉ còn ${onHand - alreadyTaken}`,
      }
    }
    reserved.set(line.lotId, alreadyTaken + line.qtyInBase)
  }

  // --- Vòng 2: ghi ---
  for (const line of lines) {
    const mv = recordMovement({
      branchId: transfer.fromBranchId,
      drugId: line.drugId,
      lotId: line.lotId,
      type: 'transfer_out',
      // ÂM: xuất khỏi chi nhánh gửi.
      qtyDelta: -line.qtyInBase,
      refType: 'stock_transfer',
      refId: transfer.id,
      createdBy: userId,
    })
    if ('error' in mv) return { code: 'MOVEMENT_FAILED', error: mv.error }
  }

  transfer.status = 'in_transit'
  transfer.approvedAt = new Date().toISOString()
  transfer.approvedBy = userId
  return { ok: true, transfer }
}

/**
 * Nhận hàng: CỘNG tồn chi nhánh nhận theo số thực nhận, giữ nguyên lotId.
 * Phần lệch KHÔNG sinh movement riêng; lý do lưu trên dòng phiếu.
 */
export function receiveTransfer(
  transferId: string,
  userId: string,
  received: { lineId: string; qtyReceived: number; varianceReason?: string }[]
): TransferResult {
  const g = guard(transferId, 'receive')
  if ('error' in g) return g
  const transfer = g.transfer
  const lines = linesOf(transferId)

  // --- Vòng 1: kiểm ---
  for (const line of lines) {
    const r = received.find((x) => x.lineId === line.id)
    if (!r) {
      return { code: 'MISSING_LINE', error: 'Thiếu số thực nhận của một dòng' }
    }
    if (r.qtyReceived > line.qtyInBase) {
      return {
        code: 'RECEIVED_TOO_MUCH',
        error: `Không thể nhận ${r.qtyReceived} khi chỉ xuất ${line.qtyInBase}`,
      }
    }
    if (r.qtyReceived !== line.qtyInBase && !r.varianceReason?.trim()) {
      return {
        code: 'VARIANCE_REASON_REQUIRED',
        error: 'Nhận lệch số lượng thì phải nhập lý do',
      }
    }
  }

  // --- Vòng 2: ghi ---
  for (const line of lines) {
    const r = received.find((x) => x.lineId === line.id)!

    // Đọc tồn kho nhận + giá vốn kho gửi TRƯỚC khi ghi movement.
    const qtyBefore = onHandByDrug(transfer.toBranchId, line.drugId)
    const src = getDrugCost(transfer.fromBranchId, line.drugId)

    // Cộng số THỰC NHẬN vào kho nhận.
    const inMv = recordMovement({
      branchId: transfer.toBranchId,
      drugId: line.drugId,
      lotId: line.lotId,
      type: 'transfer_in',
      qtyDelta: r.qtyReceived,
      refType: 'stock_transfer',
      refId: transfer.id,
      createdBy: userId,
    })
    if ('error' in inMv) return { code: 'MOVEMENT_FAILED', error: inMv.error }

    // Hàng chuyển mang giá vốn bình quân của kho gửi sang kho nhận.
    if (src && r.qtyReceived > 0) {
      applyPurchaseCost({
        branchId: transfer.toBranchId,
        drugId: line.drugId,
        qtyBefore,
        qtyIn: r.qtyReceived,
        unitCostBase: src.avgCost,
        keepLastPurchase: true,
      })
    }

    // KHÔNG ghi thêm movement cho phần hụt. Sổ đã tự phản ánh đúng:
    // transfer_out -500 ở kho gửi + transfer_in +480 ở kho nhận = -20,
    // tức là sổ đã ghi nhận mất 20 ở chặng vận chuyển. Lý do lệch lưu trên
    // chính dòng phiếu. Thêm movement delta 0 chỉ làm nhiễu sổ và dễ khiến
    // báo cáo ở Plan 08 đếm sai số dòng biến động.
    line.qtyReceived = r.qtyReceived
    line.varianceReason = r.varianceReason
  }

  transfer.status = 'received'
  transfer.receivedAt = new Date().toISOString()
  return { ok: true, transfer }
}

/**
 * Huỷ phiếu. Từ `draft` thì chỉ đổi status. Từ `in_transit` thì phải TRẢ HÀNG
 * VỀ CHI NHÁNH GỬI bằng `transfer_in` — đây là hàng quay đầu, không phải lệch
 * kiểm kê nên không dùng `adjustment`.
 */
export function cancelTransfer(transferId: string, userId: string): TransferResult {
  const g = guard(transferId, 'cancel')
  if ('error' in g) return g
  const transfer = g.transfer

  if (transfer.status === 'in_transit') {
    for (const line of linesOf(transferId)) {
      const mv = recordMovement({
        branchId: transfer.fromBranchId,
        drugId: line.drugId,
        lotId: line.lotId,
        type: 'transfer_in',
        // DƯƠNG: hàng quay về kho gửi.
        qtyDelta: line.qtyInBase,
        refType: 'stock_transfer_cancel',
        refId: transfer.id,
        createdBy: userId,
      })
      if ('error' in mv) return { code: 'MOVEMENT_FAILED', error: mv.error }
    }
  }

  transfer.status = 'cancelled'
  return { ok: true, transfer }
}
