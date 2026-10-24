/**
 * Công thức tiền phiếu nhập (KiotViet, đã kiểm chứng): dùng chung cho mock server và màn nhập hàng.
 * Mọi số tiền làm tròn tới đồng.
 */
export type AmountValueType = 'vnd' | 'pct'
export type ExpenseKind = 'supplier' | 'other'

/** Khoản tiền nhập kiểu VND hoặc % trên `base` → VND (không âm). */
export const toVnd = (valueType: AmountValueType, value: number, base: number) =>
  Math.max(0, Math.round(valueType === 'pct' ? (base * value) / 100 : value))

export type AmountLine = { qty: number; unitCost: number; discount: number }
export type AmountExpense = { kind: ExpenseKind; valueType: AmountValueType; value: number }

/**
 * Tổng tiền hàng → giảm giá phiếu (kẹp ≤ tổng) → chi phí % tính trên (tổng − giảm giá)
 * → Cần trả NCC = tổng − giảm giá + chi phí trả NCC + VAT. Chi phí khác không vào Cần trả.
 */
export function receiptAmounts(input: {
  lines: AmountLine[]
  discountType: AmountValueType
  discountValue: number
  expenses: AmountExpense[]
  /** VAT (chỉ phiếu BE; mock không truyền → 0). Cộng vào Cần trả NCC. */
  vatAmount?: number
}) {
  const goodsAmount = input.lines.reduce((s, l) => s + Math.round(l.qty * Math.max(0, l.unitCost - l.discount)), 0)
  const discount = Math.min(toVnd(input.discountType, input.discountValue, goodsAmount), goodsAmount)
  const base = goodsAmount - discount
  const expenseAmounts = input.expenses.map((e) => toVnd(e.valueType, e.value, base))
  const sumKind = (kind: ExpenseKind) =>
    input.expenses.reduce((s, e, i) => s + (e.kind === kind ? expenseAmounts[i] : 0), 0)
  const supplierExpense = sumKind('supplier')
  const otherExpense = sumKind('other')
  return { goodsAmount, discount, expenseAmounts, supplierExpense, otherExpense, payable: base + supplierExpense + Math.max(0, Math.round(input.vatAmount ?? 0)) }
}

/**
 * Phân bổ `adj` (âm = giảm giá phiếu, dương = chi phí) vào giá trị từng dòng theo tỷ lệ thành tiền.
 * Tổng thành tiền = 0 (hàng 0đ) → chia theo `zeroWeights` (qtyInBase). Dòng cuối nhận phần lẻ.
 */
export function allocateLineValues(lineAmounts: number[], zeroWeights: number[], adj: number): number[] {
  const total = lineAmounts.reduce((s, a) => s + a, 0)
  const weights = total > 0 ? lineAmounts : zeroWeights
  const wSum = weights.reduce((s, w) => s + w, 0)
  if (wSum <= 0 || adj === 0) return [...lineAmounts]
  let used = 0
  return lineAmounts.map((a, i) => {
    const share = i === lineAmounts.length - 1 ? adj - used : Math.round((adj * weights[i]) / wSum)
    used += share
    return Math.max(0, a + share)
  })
}
