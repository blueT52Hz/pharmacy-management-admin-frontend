import type {
  DisposalDetail,
  InternalUseDetail,
  PurchaseReturnDetail,
  StockCountDetail,
  StockCountLineView,
} from '@/api/contract'
import {
  beHeaderBase,
  beLineBase,
  countDrugs,
  itemNotesOf,
  type BeAdjustmentCtx,
  type BeAdjustmentDetail,
} from './be-adjustment-adapter'

/**
 * Phiếu điều chỉnh BE (đã parse) → view model chi tiết FE của 4 màn (design Phần A). Tổng tự tính từ dòng
 * (BE list/detail không có). Trường BE chưa có (người xuất/trả/nhận, loại xuất, tiền trả NCC, DQG) để rỗng/0 —
 * UI khoá hoặc bọc BeMissing. Ngày phiếu = `createdAt` (BE không có ngày riêng).
 */

/** Kiểm kê: dòng = lô; chênh lệch `quantity` BE đã chốt lúc lập phiếu (đếm − sổ sách). */
export function toFeStockCountDetail(raw: BeAdjustmentDetail, ctx: BeAdjustmentCtx): StockCountDetail {
  const lines: StockCountLineView[] = raw.items.map((it) => {
    const base = beLineBase(it, raw, ctx)
    return {
      id: it.id,
      countId: raw.id,
      drugId: base.drugId,
      lotId: base.lotId,
      systemQty: it.systemQuantity ?? 0,
      countedQty: it.actualQuantity ?? null,
      reason: base.reason,
      drugCode: base.drugCode,
      drugName: base.drugName,
      unitName: base.unitName,
      lotNumber: base.lotNumber,
      expDate: base.expDate,
      unitCost: base.unitCost,
    }
  })
  let diffUp = 0, diffDown = 0, diffUpValue = 0, diffDownValue = 0
  raw.items.forEach((it, i) => {
    if (it.quantity > 0) { diffUp += it.quantity; diffUpValue += it.quantity * lines[i].unitCost }
    else if (it.quantity < 0) { diffDown += -it.quantity; diffDownValue += -it.quantity * lines[i].unitCost }
  })
  const head = beHeaderBase(raw)
  return {
    id: head.id, code: head.code, branchId: head.branchId,
    countDate: raw.createdAt, status: head.status, note: head.note,
    createdBy: head.createdBy, createdAt: head.createdAt,
    completedBy: head.completedBy, completedAt: head.completedAt,
    reason: head.reason, cancelReason: head.cancelReason, cancelledBy: head.cancelledBy, cancelledAt: head.cancelledAt,
    createdByName: head.createdByName, completedByName: head.completedByName, cancelledByName: head.cancelledByName,
    lineCount: countDrugs(lines),
    totalCounted: lines.reduce((s, l) => s + (l.countedQty ?? 0), 0),
    totalDiff: diffUp - diffDown,
    diffUp, diffDown,
    totalDiffValue: diffUpValue - diffDownValue, diffUpValue, diffDownValue,
    lines,
  }
}

/** Xuất huỷ / nội bộ có chung phần dòng + tổng. */
function outboundLines(raw: BeAdjustmentDetail, ctx: BeAdjustmentCtx) {
  const confirmed = raw.status === 'CONFIRMED'
  const lines = raw.items.map((it) => {
    const b = beLineBase(it, raw, ctx)
    return {
      id: b.id, drugId: b.drugId, lotId: b.lotId, qty: b.qty,
      // Nháp: BE chưa chốt giá vốn (null như mock); hiển thị = giá vốn bình quân tạm tính.
      unitCost: confirmed ? b.unitCost : null,
      drugCode: b.drugCode, drugName: b.drugName, unitName: b.unitName,
      lotNumber: b.lotNumber, expDate: b.expDate, displayCost: b.unitCost, reason: b.reason,
    }
  })
  return {
    lines,
    lineCount: countDrugs(lines),
    totalQty: lines.reduce((s, l) => s + l.qty, 0),
    totalValue: lines.reduce((s, l) => s + l.qty * l.displayCost, 0),
  }
}

export function toFeDisposalDetail(raw: BeAdjustmentDetail, ctx: BeAdjustmentCtx): DisposalDetail {
  const head = beHeaderBase(raw)
  const { lines, ...totals } = outboundLines(raw, ctx)
  return {
    id: head.id, code: head.code, branchId: head.branchId, branchName: head.branchName,
    disposedAt: raw.createdAt, status: head.status,
    issuerId: '', issuerName: '',
    note: head.note, reason: head.reason, cancelReason: head.cancelReason,
    itemNotes: itemNotesOf(lines),
    createdBy: head.createdBy, createdByName: head.createdByName, createdAt: head.createdAt,
    completedBy: head.completedBy, completedByName: head.completedByName, completedAt: head.completedAt,
    cancelledBy: head.cancelledBy, cancelledByName: head.cancelledByName, cancelledAt: head.cancelledAt,
    ...totals,
    lines: lines.map(({ reason: _r, ...l }) => ({ ...l, disposalId: raw.id })),
  }
}

/** Xuất nội bộ = `OTHER` quantity âm. Loại xuất / người xuất / người nhận BE chưa có. */
export function toFeInternalUseDetail(raw: BeAdjustmentDetail, ctx: BeAdjustmentCtx): InternalUseDetail {
  const head = beHeaderBase(raw)
  const { lines, ...totals } = outboundLines(raw, ctx)
  return {
    id: head.id, code: head.code, branchId: head.branchId, branchName: head.branchName,
    usedAt: raw.createdAt, status: head.status,
    issuerId: '', issuerName: '',
    note: head.note, reason: head.reason, cancelReason: head.cancelReason,
    createdBy: head.createdBy, createdByName: head.createdByName, createdAt: head.createdAt,
    completedBy: head.completedBy, completedByName: head.completedByName, completedAt: head.completedAt,
    cancelledBy: head.cancelledBy, cancelledByName: head.cancelledByName, cancelledAt: head.cancelledAt,
    ...totals,
    lines: lines.map(({ reason: _r, ...l }) => ({ ...l, internalUseId: raw.id })),
  }
}

/** Trả NCC: BE không có tiền (giá trả, giảm giá, chi phí, trả tiền) → 0, UI bọc BeMissing. */
export function toFePurchaseReturnDetail(raw: BeAdjustmentDetail, ctx: BeAdjustmentCtx): PurchaseReturnDetail {
  const head = beHeaderBase(raw)
  const { lines, ...totals } = outboundLines(raw, ctx)
  return {
    id: head.id, code: head.code, branchId: head.branchId, branchName: head.branchName,
    supplierId: raw.supplier?.id ?? '', supplierCode: raw.supplier?.code ?? '', supplierName: raw.supplier?.name ?? '',
    returnerId: '', returnerName: '',
    returnedAt: raw.createdAt, status: head.status,
    note: head.note, reason: head.reason, cancelReason: head.cancelReason,
    itemNotes: itemNotesOf(lines),
    discountType: 'vnd', discountValue: 0, discount: 0, refundExpenses: [],
    goodsAmount: 0, refundExpense: 0, totalAmount: 0, supplierPaid: 0, payMethod: 'cash', debtAmount: 0,
    createdBy: head.createdBy, createdByName: head.createdByName, createdAt: head.createdAt,
    updatedAt: raw.updatedAt ?? undefined,
    completedBy: head.completedBy, completedByName: head.completedByName, completedAt: head.completedAt,
    cancelledBy: head.cancelledBy, cancelledByName: head.cancelledByName, cancelledAt: head.cancelledAt,
    totalQty: totals.totalQty, itemCount: totals.lineCount,
    lines: lines.map((l) => ({
      id: l.id, returnId: raw.id, drugId: l.drugId, lotId: l.lotId, qty: l.qty,
      unitCost: l.displayCost, returnPrice: 0, lineAmount: 0,
      drugCode: l.drugCode, drugName: l.drugName, unitName: l.unitName, lotNumber: l.lotNumber, expDate: l.expDate,
    })),
  }
}
