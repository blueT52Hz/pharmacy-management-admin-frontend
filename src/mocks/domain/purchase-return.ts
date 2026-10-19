import {
  DISPOSAL_CANCELLABLE_DQG,
  DQG_TX_STATUS_LABELS,
  type GoodsReceipt,
  type PurchaseReturn,
  type PurchaseReturnExpense,
  type PurchaseReturnStatus,
} from '@/api/contract'
import { isUserActive } from '@/mocks/lib/user-view'
import { store } from '@/mocks/store'
import { buildPurchaseReturnLines, buildReturnable, type PurchaseReturnFail } from './purchase-return-lines'
import { recordMovement } from './stock'

/** NCC (đang hợp tác), người trả (còn hoạt động), phiếu nhập gốc (đã nhập, cùng chi nhánh + NCC). */
export function validatePurchaseReturnRefs(input: {
  branchId: string
  supplierId: string
  returnerId: string
  goodsReceiptId?: string
}): { receipt?: GoodsReceipt } | PurchaseReturnFail {
  const supplier = store.suppliers.find((s) => s.id === input.supplierId)
  if (!supplier || !supplier.isActive) {
    return { code: 'SUPPLIER_INVALID', error: 'Nhà cung cấp không tồn tại hoặc đã ngừng hợp tác' }
  }
  if (!store.users.some((u) => u.id === input.returnerId && isUserActive(u))) {
    return { code: 'RETURNER_INVALID', error: 'Người trả không tồn tại hoặc đã bị khoá' }
  }
  if (!input.goodsReceiptId) return {}
  const receipt = store.goodsReceipts.find((r) => r.id === input.goodsReceiptId)
  if (!receipt || receipt.status !== 'confirmed') {
    return { code: 'RECEIPT_NOT_RETURNABLE', error: 'Phiếu nhập gốc không tồn tại hoặc chưa nhập hàng' }
  }
  if (receipt.branchId !== input.branchId || receipt.supplierId !== input.supplierId) {
    return { code: 'RECEIPT_MISMATCH', error: 'Phiếu nhập gốc khác chi nhánh hoặc nhà cung cấp' }
  }
  return { receipt }
}

/** Chi phí hoàn lại: chỉ khi trả theo phiếu, chỉ chi phí được hoàn của phiếu gốc, ≤ phần CÒN hoàn được. */
export function buildRefundExpenses(
  receipt: GoodsReceipt | undefined,
  inputs: { expenseTypeId: string; amount: number }[]
): { expenses: PurchaseReturnExpense[] } | PurchaseReturnFail {
  const wanted = inputs.filter((e) => e.amount > 0)
  if (!receipt) {
    return wanted.length
      ? { code: 'REFUND_EXPENSE_INVALID', error: 'Phiếu trả nhanh không có chi phí nhập hoàn lại' }
      : { expenses: [] }
  }
  const allowed = buildReturnable(receipt).expenses
  const expenses: PurchaseReturnExpense[] = []
  for (const e of wanted) {
    const a = allowed.find((x) => x.expenseTypeId === e.expenseTypeId)
    if (!a) return { code: 'REFUND_EXPENSE_INVALID', error: 'Chi phí không được hoàn lại theo phiếu nhập gốc' }
    if (e.amount > a.remaining) {
      return { code: 'REFUND_EXPENSE_INVALID', error: `${a.name}: chi trên phiếu trả vượt số còn hoàn được (${a.remaining})` }
    }
    expenses.push({
      expenseTypeId: a.expenseTypeId, code: a.code, name: a.name,
      receivedAmount: a.receivedAmount, amount: Math.round(e.amount),
    })
  }
  return { expenses }
}

/** Hoàn thành: kiểm lại TOÀN BỘ (tồn, còn trả được, tiền) rồi mới trừ tồn — thiếu một lô thì không trừ lô nào. */
export function completePurchaseReturn(doc: PurchaseReturn, userId: string): { ok: true } | PurchaseReturnFail {
  if (doc.status !== 'draft') return { code: 'INVALID_STATUS', error: 'Chỉ hoàn thành được phiếu tạm' }
  const lines = store.purchaseReturnLines.filter((l) => l.returnId === doc.id)
  if (lines.length === 0) return { code: 'EMPTY_DOC', error: 'Phiếu chưa có hàng nào' }
  if (doc.supplierPaid > doc.totalAmount) {
    return { code: 'SUPPLIER_PAID_EXCEEDS', error: 'Tiền NCC trả lớn hơn số NCC cần trả' }
  }
  const receipt = doc.goodsReceiptId ? store.goodsReceipts.find((r) => r.id === doc.goodsReceiptId) : undefined
  if (doc.goodsReceiptId && receipt?.status !== 'confirmed') {
    return { code: 'RECEIPT_NOT_RETURNABLE', error: 'Phiếu nhập gốc không còn ở trạng thái đã nhập hàng' }
  }
  const check = buildPurchaseReturnLines(
    doc.id, doc.branchId,
    lines.map((l) => ({ lotId: l.lotId, qty: l.qty, returnPrice: l.returnPrice, goodsReceiptLineId: l.goodsReceiptLineId })),
    receipt, true
  )
  if ('code' in check) return check
  // Phiếu trả khác của cùng phiếu nhập có thể đã hoàn chi phí sau lúc lưu tạm → kiểm lại phần còn hoàn được.
  const exp = buildRefundExpenses(receipt, doc.refundExpenses)
  if ('code' in exp) return exp

  // recordMovement là nơi duy nhất sửa tồn.
  for (const l of lines) {
    const mv = recordMovement({
      branchId: doc.branchId, drugId: l.drugId, lotId: l.lotId, type: 'purchase_return',
      qtyDelta: -l.qty, refType: 'purchase_return', refId: doc.id, createdBy: userId,
    })
    if ('error' in mv) return { code: 'MOVEMENT_FAILED', error: mv.error }
  }
  const now = new Date().toISOString()
  doc.status = 'completed'
  doc.completedBy = userId
  doc.completedAt = now
  doc.updatedAt = now
  return { ok: true }
}

/** Giao dịch DQG của phiếu (xếp lúc Hoàn thành). Id `pr-…` không trùng chứng từ khác. */
export const dqgTxOfPurchaseReturn = (id: string) =>
  store.dqgTransactions.find((t) => t.docType === 'stock_out' && t.docId === id)

/**
 * Hủy. Phiếu tạm: đổi trạng thái. Phiếu đã trả: chỉ khi DQG chưa ghi nhận → hoàn tồn đúng lô,
 * giao dịch DQG → `skipped`. Dòng sổ nợ tự thành "Đã hủy" vì sổ nợ tính lại từ trạng thái phiếu.
 */
export function cancelPurchaseReturn(
  doc: PurchaseReturn,
  userId: string
): { ok: true; from: PurchaseReturnStatus } | PurchaseReturnFail {
  const from = doc.status
  if (from === 'cancelled') return { code: 'INVALID_STATUS', error: 'Phiếu đã hủy' }
  if (from === 'completed') {
    const tx = dqgTxOfPurchaseReturn(doc.id)
    if (tx && !DISPOSAL_CANCELLABLE_DQG.includes(tx.status)) {
      return {
        code: 'DQG_ALREADY_SENT',
        error: `Phiếu đã gửi CSDL Dược Quốc gia (${DQG_TX_STATUS_LABELS[tx.status]}). Hãy hủy phiếu trên cổng DQG; phần mềm không hủy được.`,
      }
    }
    for (const l of store.purchaseReturnLines.filter((x) => x.returnId === doc.id)) {
      const mv = recordMovement({
        branchId: doc.branchId, drugId: l.drugId, lotId: l.lotId, type: 'purchase_return',
        // DƯƠNG: hoàn đúng lô đã trả.
        qtyDelta: l.qty, refType: 'purchase_return_cancel', refId: doc.id, createdBy: userId,
      })
      if ('error' in mv) return { code: 'MOVEMENT_FAILED', error: mv.error }
    }
    if (tx) {
      tx.status = 'skipped'
      tx.messages = ['Phiếu đã hủy trên phần mềm — không gửi lên CSDL Dược Quốc gia']
    }
  }
  const now = new Date().toISOString()
  doc.status = 'cancelled'
  doc.cancelledBy = userId
  doc.cancelledAt = now
  doc.updatedAt = now
  return { ok: true, from }
}
