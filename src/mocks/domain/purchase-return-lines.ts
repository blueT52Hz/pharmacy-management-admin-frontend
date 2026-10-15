import type {
  GoodsReceipt, GoodsReceiptLine, Lot, PurchaseReturnLine, PurchaseReturnLineInput,
  PurchaseReturnShortage, ReturnableReceipt,
} from '@/api/contract'
import { formatLotNumber } from '@/lib/default-lot'
import { allocateLineValues } from '@/lib/goods-receipt-amounts'
import { store } from '@/mocks/store'
import { getDrugCost } from './drug-cost'
import { onHandByLot } from './stock'

export type PurchaseReturnFail = { code: string; error: string; details?: unknown }

let lineSeq = 16000

/** Lô mà dòng phiếu nhập đã sinh lúc xác nhận: theo (thuốc, số lô), hàng không theo lô → lô mặc định. */
export function receiptLineLot(line: GoodsReceiptLine): Lot | undefined {
  const drug = store.drugs.find((d) => d.id === line.drugId)
  if (!drug) return undefined
  return drug.trackLots
    ? store.lots.find((l) => l.drugId === line.drugId && l.lotNumber === line.lotNumber)
    : store.lots.find((l) => l.drugId === line.drugId && l.isDefault)
}

/** SL (đơn vị gốc) đã trả của một dòng phiếu nhập — CHỈ phiếu trả đã Hoàn thành. */
export function returnedQty(goodsReceiptLineId: string): number {
  const done = new Set(store.purchaseReturns.filter((r) => r.status === 'completed').map((r) => r.id))
  return store.purchaseReturnLines
    .filter((l) => l.goodsReceiptLineId === goodsReceiptLineId && done.has(l.returnId))
    .reduce((s, l) => s + l.qty, 0)
}

/** Giá vốn / đơn vị gốc từng dòng phiếu nhập — cùng cách phân bổ như lúc xác nhận (confirmReceipt). */
function receiptUnitCosts(receipt: GoodsReceipt, lines: GoodsReceiptLine[]): Map<string, number> {
  const adj = (receipt.supplierExpense ?? 0) + (receipt.otherExpense ?? 0) - (receipt.discount ?? 0)
  const values = allocateLineValues(lines.map((l) => l.lineAmount), lines.map((l) => l.qtyInBase), adj)
  return new Map(lines.map((l, i) => [l.id, l.qtyInBase > 0 ? Math.round(values[i] / l.qtyInBase) : 0]))
}

const refundable = (expenseTypeId: string) =>
  !!store.purchaseExpenseTypes.find((t) => t.id === expenseTypeId)?.refundOnReturn

/** Đã hoàn một loại chi phí của phiếu nhập qua các phiếu trả đã Hoàn thành — chặn hoàn lặp nhiều phiếu. */
function refundedExpense(receiptId: string, expenseTypeId: string): number {
  return store.purchaseReturns
    .filter((r) => r.goodsReceiptId === receiptId && r.status === 'completed')
    .flatMap((r) => r.refundExpenses)
    .filter((e) => e.expenseTypeId === expenseTypeId)
    .reduce((s, e) => s + e.amount, 0)
}

/** Dữ liệu màn "trả theo phiếu nhập": các dòng lô + còn trả được + chi phí được hoàn. */
export function buildReturnable(receipt: GoodsReceipt): ReturnableReceipt {
  const lines = store.goodsReceiptLines.filter((l) => l.receiptId === receipt.id)
  const costs = receiptUnitCosts(receipt, lines)
  const out: ReturnableReceipt['lines'] = []
  for (const l of lines) {
    const lot = receiptLineLot(l)
    const drug = store.drugs.find((d) => d.id === l.drugId)
    if (!lot || !drug) continue
    const returned = returnedQty(l.id)
    const lotStock = onHandByLot(receipt.branchId, lot.id)
    out.push({
      goodsReceiptLineId: l.id, drugId: l.drugId, lotId: lot.id,
      drugCode: drug.code, drugName: drug.name,
      unitName: store.units.find((u) => u.id === drug.baseUnitId)?.name ?? '',
      lotNumber: formatLotNumber(lot.lotNumber), expDate: lot.expDate,
      unitCost: costs.get(l.id) ?? 0,
      received: l.qtyInBase, returned, lotStock,
      maxReturnable: Math.max(0, Math.min(l.qtyInBase - returned, lotStock)),
    })
  }
  const supplier = store.suppliers.find((s) => s.id === receipt.supplierId)
  return {
    receiptId: receipt.id, receiptCode: receipt.code, branchId: receipt.branchId, supplierId: receipt.supplierId,
    supplierName: supplier?.name ?? '', goodsAmount: receipt.goodsAmount ?? 0, lines: out,
    expenses: (receipt.expenses ?? [])
      .filter((e) => e.kind === 'supplier' && e.amount > 0 && refundable(e.expenseTypeId))
      .map((e) => ({
        expenseTypeId: e.expenseTypeId, code: e.code, name: e.name, receivedAmount: e.amount,
        remaining: Math.max(0, e.amount - refundedExpense(receipt.id, e.expenseTypeId)),
      })),
  }
}

const drugNameOf = (drugId: string) => store.drugs.find((d) => d.id === drugId)?.name ?? drugId

/**
 * Dựng dòng từ input. Gộp theo (lô, dòng phiếu nhập). Lô phải có ở chi nhánh.
 * Trả theo phiếu: dòng phiếu nhập phải thuộc phiếu và đúng lô; KHÔNG được thêm lô ngoài phiếu.
 * strict (Hoàn thành): SL ≤ đã nhập − đã trả và ≤ tồn lô (gộp mọi dòng cùng lô). Gom mọi lỗi cùng loại.
 */
export function buildPurchaseReturnLines(
  docId: string,
  branchId: string,
  inputs: PurchaseReturnLineInput[],
  receipt: GoodsReceipt | undefined,
  strict: boolean
): { lines: PurchaseReturnLine[] } | PurchaseReturnFail {
  const merged = new Map<string, PurchaseReturnLineInput>()
  for (const i of inputs) {
    const key = `${i.lotId}|${i.goodsReceiptLineId ?? ''}`
    const prev = merged.get(key)
    merged.set(key, prev ? { ...prev, qty: prev.qty + i.qty } : { ...i })
  }
  const receiptLines = receipt ? store.goodsReceiptLines.filter((l) => l.receiptId === receipt.id) : []
  const costs = receipt ? receiptUnitCosts(receipt, receiptLines) : new Map<string, number>()

  const lines: PurchaseReturnLine[] = []
  const exceeds: PurchaseReturnShortage[] = []
  for (const i of merged.values()) {
    const lot = store.lots.find((l) => l.id === i.lotId)
    const level = store.stockLevels.find((s) => s.branchId === branchId && s.lotId === i.lotId)
    if (!lot || !level) return { code: 'LOT_NOT_IN_BRANCH', error: 'Có lô không thuộc chi nhánh của phiếu' }
    let unitCost: number
    if (receipt) {
      const rl = receiptLines.find((l) => l.id === i.goodsReceiptLineId)
      if (!rl || receiptLineLot(rl)?.id !== lot.id) {
        return { code: 'LINE_NOT_IN_RECEIPT', error: 'Có dòng không thuộc phiếu nhập gốc' }
      }
      unitCost = costs.get(rl.id) ?? 0
      const available = Math.max(0, rl.qtyInBase - returnedQty(rl.id))
      if (strict && i.qty > available) {
        exceeds.push({
          lotId: lot.id, goodsReceiptLineId: rl.id, lotNumber: formatLotNumber(lot.lotNumber),
          drugName: drugNameOf(lot.drugId), requested: i.qty, available,
        })
      }
    } else {
      if (i.goodsReceiptLineId) return { code: 'LINE_NOT_IN_RECEIPT', error: 'Phiếu trả nhanh không gắn dòng phiếu nhập' }
      unitCost = Math.round(getDrugCost(branchId, lot.drugId)?.avgCost ?? 0)
    }
    lines.push({
      id: `prl-${++lineSeq}`, returnId: docId, drugId: lot.drugId, lotId: lot.id, qty: i.qty,
      unitCost, returnPrice: i.returnPrice, lineAmount: Math.round(i.qty * i.returnPrice),
      goodsReceiptLineId: i.goodsReceiptLineId,
    })
  }
  if (exceeds.length) {
    const list = exceeds.map((s) => `${s.drugName} lô ${s.lotNumber} (trả ${s.requested}, còn trả được ${s.available})`)
    return { code: 'RETURN_EXCEEDS_RECEIVED', error: `Vượt số lượng đã nhập: ${list.join('; ')}`, details: exceeds }
  }
  if (strict) {
    const byLot = new Map<string, number>()
    for (const l of lines) byLot.set(l.lotId, (byLot.get(l.lotId) ?? 0) + l.qty)
    const shortages: PurchaseReturnShortage[] = []
    for (const [lotId, qty] of byLot) {
      const available = onHandByLot(branchId, lotId)
      if (qty <= available) continue
      const lot = store.lots.find((l) => l.id === lotId)!
      shortages.push({ lotId, lotNumber: formatLotNumber(lot.lotNumber), drugName: drugNameOf(lot.drugId), requested: qty, available })
    }
    if (shortages.length) {
      const list = shortages.map((s) => `${s.drugName} lô ${s.lotNumber} (cần ${s.requested}, còn ${s.available})`)
      return { code: 'INSUFFICIENT_STOCK', error: `Không đủ tồn: ${list.join('; ')}`, details: shortages }
    }
  }
  return { lines }
}
