import type { PriceBook, PriceBookFormula, PriceBookItem } from '@/api/contract'
import { store } from '@/mocks/store'
import { getDrugCost } from './drug-cost'

type StoredBook = Omit<PriceBook, 'itemCount'>

export const bookItemsOf = (bookId: string): PriceBookItem[] =>
  store.priceBookItems.filter((i) => i.priceBookId === bookId)

export const withItemCount = (b: StoredBook): PriceBook => ({ ...b, itemCount: bookItemsOf(b.id).length })

/** Số → thêm/cập nhật; null → bỏ hàng khỏi bảng. */
export function setBookItemPrice(bookId: string, drugId: string, unitId: string, price: number | null): void {
  const idx = store.priceBookItems.findIndex(
    (i) => i.priceBookId === bookId && i.drugId === drugId && i.unitId === unitId
  )
  if (price === null) {
    if (idx >= 0) store.priceBookItems.splice(idx, 1)
    return
  }
  if (idx >= 0) store.priceBookItems[idx] = { ...store.priceBookItems[idx], price }
  else store.priceBookItems.push({ priceBookId: bookId, drugId, unitId, price })
}

/**
 * Giá gốc của công thức cho một (hàng, đơn vị).
 * Giá vốn/giá nhập cuối lưu theo đơn vị gốc của chi nhánh → nhân hệ số đơn vị.
 * null = không tính được (đơn vị không thuộc hàng, hoặc bảng gốc không có hàng này).
 */
export function basePriceFor(base: string, branchId: string | null, drugId: string, unitId: string): number | null {
  const conv = store.drugUnitConversions.find((c) => c.drugId === drugId && c.unitId === unitId)
  if (!conv) return null
  if (base === 'general') return conv.sellPrice
  if (base === 'avgCost' || base === 'lastPurchaseCost') {
    const cost = branchId ? getDrugCost(branchId, drugId) : undefined
    return (cost?.[base] ?? 0) * conv.factor
  }
  return (
    store.priceBookItems.find((i) => i.priceBookId === base && i.drugId === drugId && i.unitId === unitId)?.price ??
    null
  )
}

/** Giá mới = gốc ± số tiền hoặc ± %, làm tròn đồng, không âm. */
export function applyFormula(f: PriceBookFormula, basePrice: number): number {
  const delta = f.unit === '%' ? (basePrice * f.amount) / 100 : f.amount
  return Math.max(0, Math.round(f.op === '+' ? basePrice + delta : basePrice - delta))
}

/** null = bảng dùng được cho (chi nhánh, người bán) lúc `now`; ngược lại là lý do bằng tiếng Việt. */
export function priceBookUnavailableReason(
  book: StoredBook,
  branchId: string,
  userId: string,
  now = new Date()
): string | null {
  if (book.status !== 'active') return `Bảng giá "${book.name}" đang ở trạng thái chưa áp dụng`
  const t = now.getTime()
  if (t < new Date(book.startAt).getTime() || t > new Date(book.endAt).getTime()) {
    return `Bảng giá "${book.name}" không còn trong thời gian hiệu lực`
  }
  if (book.branchIds.length && !book.branchIds.includes(branchId)) {
    return `Bảng giá "${book.name}" không áp dụng cho chi nhánh này`
  }
  if (book.userIds.length && !book.userIds.includes(userId)) {
    return `Bảng giá "${book.name}" không áp dụng cho người bán này`
  }
  return null
}
