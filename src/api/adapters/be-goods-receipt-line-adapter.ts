import { z } from 'zod'
import type { GoodsReceiptLineView, ReceiptExpense } from '@/api/contract'
import { DEFAULT_LOT_NUMBER } from '@/lib/default-lot'

/**
 * Dòng + chi phí của phiếu nhập BE → view model FE (đợt 4 bổ sung): giảm giá/đơn vị (`unitDiscount`), ghi chú
 * dòng (`note`), chi phí nhập (bản chụp JSONB `expenses`). Tiền parse `z.coerce.number()` (BigInt → chuỗi).
 */
const money = z.coerce.number()
const idName = z.object({ id: z.string(), code: z.string().nullish(), name: z.string() })

export const beReceiptItemSchema = z.object({
  id: z.string(),
  productId: z.string(),
  productUnitId: z.string(),
  quantity: money,
  conversionRate: money,
  baseQuantity: money,
  importPrice: money,
  /** Cột mới (phase 03); phiếu cũ = 0. */
  unitDiscount: money.nullish(),
  totalPrice: money,
  batchNumber: z.string(),
  manufacturingDate: z.string().nullish(),
  expiryDate: z.string(),
  note: z.string().nullish(),
  product: idName,
  productUnit: z.object({ id: z.string(), unit: idName }),
})
export type BeReceiptItem = z.infer<typeof beReceiptItemSchema>

/** Bản chụp chi phí BE: `amount` do server tính; `null` khi phiếu không có chi phí. */
export const beReceiptExpensesSchema = z.array(z.object({
  code: z.string(),
  name: z.string(),
  kind: z.enum(['SUPPLIER', 'OTHER']),
  valueType: z.enum(['VND', 'PCT']),
  value: money,
  amount: money.nullish(),
})).nullish()

/** Dòng hàng không theo lô gửi lên là `KHONG-LO` → đọc về lot/mfg/exp rỗng như FE vẫn làm. */
export const isBeNoLotItem = (item: Pick<BeReceiptItem, 'batchNumber'>) => item.batchNumber === DEFAULT_LOT_NUMBER

export function toFeReceiptLines(receiptId: string, items: BeReceiptItem[]): GoodsReceiptLineView[] {
  return items.map((it) => {
    const noLot = isBeNoLotItem(it)
    return {
      id: it.id,
      receiptId,
      drugId: it.product.id,
      unitId: it.productUnit.unit.id,
      qty: it.quantity,
      qtyInBase: it.baseQuantity,
      unitCost: it.importPrice,
      discount: it.unitDiscount ?? 0,
      lineAmount: it.totalPrice,
      lotNumber: noLot ? '' : it.batchNumber,
      mfgDate: noLot ? '' : (it.manufacturingDate ?? ''),
      expDate: noLot ? '' : it.expiryDate,
      drugCode: it.product.code ?? '',
      drugName: it.product.name,
      unitName: it.productUnit.unit.name,
    }
  })
}

/** Ghi chú theo thuốc = ghi chú không rỗng đầu tiên của các dòng thuốc đó. */
export function toFeItemNotes(items: BeReceiptItem[]): Record<string, string> | undefined {
  const notes: Record<string, string> = {}
  for (const it of items) {
    const text = it.note?.trim()
    if (text && !notes[it.product.id]) notes[it.product.id] = text
  }
  return Object.keys(notes).length ? notes : undefined
}

/**
 * `expenseTypeId` mock chưa biết ở tầng adapter → id tạm `be-exp-<code>`; editor map lại theo `code` với danh mục
 * mock (danh mục loại chi phí vẫn mock). Tên/mức luôn lấy từ bản chụp.
 */
export const beExpenseId = (code: string) => `be-exp-${code}`
/** Ngược của `beExpenseId` (id danh mục mock thật → giữ nguyên, BE sẽ báo không khớp mã). */
export const beExpenseCode = (expenseTypeId: string) => expenseTypeId.replace(/^be-exp-/, '')

export function toFeExpenses(raw: z.infer<typeof beReceiptExpensesSchema>): ReceiptExpense[] {
  return (raw ?? []).map((e) => ({
    expenseTypeId: beExpenseId(e.code),
    code: e.code,
    name: e.name,
    kind: e.kind === 'SUPPLIER' ? 'supplier' : 'other',
    valueType: e.valueType === 'PCT' ? 'pct' : 'vnd',
    value: e.value,
    amount: e.amount ?? 0,
  }))
}
