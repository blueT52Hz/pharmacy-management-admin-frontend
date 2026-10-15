import { createGoodsReceiptSchema, type GoodsReceipt, type GoodsReceiptLine, type ReceiptExpense } from '@/api/contract'
import { receiptAmounts } from '@/lib/goods-receipt-amounts'
import { store } from '@/mocks/store'

type ParsedInput = ReturnType<typeof createGoodsReceiptSchema.parse>
type Priced = Pick<GoodsReceipt,
  'discountType' | 'discountValue' | 'discount' | 'expenses' | 'goodsAmount' | 'supplierExpense' | 'otherExpense' | 'totalAmount'>

/**
 * Server tính tiền phiếu từ input (không tin số client): kiểm giảm giá phiếu, chụp loại chi phí,
 * tính Cần trả NCC (= totalAmount). Thiết lập chi phí tắt → bỏ qua expenses.
 */
export function priceReceipt(
  input: ParsedInput,
  lines: Pick<GoodsReceiptLine, 'qty' | 'unitCost' | 'discount'>[]
): Priced | { code: string; error: string } {
  if (input.discountType === 'pct' && input.discountValue > 100) {
    return { code: 'DISCOUNT_EXCEEDS', error: 'Giảm giá phiếu không vượt quá 100%' }
  }
  const enabled = store.settings.purchaseExpenseEnabled
  const snaps: Omit<ReceiptExpense, 'amount'>[] = []
  const seen = new Set<string>()
  for (const e of enabled ? input.expenses : []) {
    if (seen.has(e.expenseTypeId)) return { code: 'EXPENSE_TYPE_INVALID', error: 'Chi phí bị chọn trùng' }
    seen.add(e.expenseTypeId)
    const t = store.purchaseExpenseTypes.find((x) => x.id === e.expenseTypeId)
    const inScope = t && (t.scope === 'all' || t.branchIds.includes(input.branchId))
    if (!t || !t.isActive || !inScope) {
      return { code: 'EXPENSE_TYPE_INVALID', error: `Chi phí${t ? ` ${t.name}` : ''} đã ngừng hoặc không áp dụng cho chi nhánh này` }
    }
    if (e.valueType === 'pct' && e.value > 100) {
      return { code: 'EXPENSE_TYPE_INVALID', error: `Chi phí ${t.name}: phần trăm không vượt quá 100` }
    }
    snaps.push({ expenseTypeId: t.id, code: t.code, name: t.name, kind: t.kind, valueType: e.valueType, value: e.value })
  }
  const a = receiptAmounts({ lines, discountType: input.discountType, discountValue: input.discountValue, expenses: snaps })
  if (input.discountType === 'vnd' && input.discountValue > a.goodsAmount) {
    return { code: 'DISCOUNT_EXCEEDS', error: 'Giảm giá phiếu không được lớn hơn tổng tiền hàng' }
  }
  return {
    discountType: input.discountType,
    discountValue: input.discountValue,
    discount: a.discount,
    expenses: snaps.map((s, i) => ({ ...s, amount: a.expenseAmounts[i] })),
    goodsAmount: a.goodsAmount,
    supplierExpense: a.supplierExpense,
    otherExpense: a.otherExpense,
    totalAmount: a.payable,
  }
}
