import type { GoodsReceiptLineInput, GoodsReceiptWithLines, SupplierPaymentMethod } from '@/api/contract'
import type { AmountValueType, ExpenseKind } from '@/lib/goods-receipt-amounts'
import { isExpired } from '@/lib/expiry'
import { isoToVnLocalInput } from '@/lib/vn-time'

/** receiptDate (ISO; phiếu cũ 'YYYY-MM-DD' = 00:00 giờ VN) -> giá trị datetime-local 'YYYY-MM-DDTHH:mm' (giờ VN). */
export const receiptToLocalInput = (s: string) => isoToVnLocalInput(s.length <= 10 ? `${s}T00:00:00+07:00` : s)

/** Lô nhập mới dưới một dòng hàng. qty theo ĐVT của dòng. */
export type LotDraft = { key: string; lotNumber: string; mfgDate: string; expDate: string; qty: number }
/** Dòng hàng trên lưới. Có lô → SL dòng = Σ SL lô (ô SL dòng khoá). discount = VND / đơn vị. */
export type ItemDraft = { key: string; drugId: string; unitId: string; qty: number; unitCost: number; discount: number; lots: LotDraft[] }
export type ExpenseDraft = { expenseTypeId: string; code: string; name: string; kind: ExpenseKind; valueType: AmountValueType; value: number }
export type HeaderDraft = {
  receiverId: string
  receiptDate: string
  supplierId: string
  invoiceNo: string
  note: string
  discountType: AmountValueType
  discountValue: number
  expenses: ExpenseDraft[]
  /** null = theo Cần trả NCC cho tới khi người dùng sửa tay. */
  payNow: number | null
  payMethod: SupplierPaymentMethod
  itemNotes: Record<string, string>
  /** VAT (VND) — chỉ chế độ BE; mock luôn 0 và không hiện ô. */
  vatAmount: number
  /** Ngày hoá đơn NCC 'YYYY-MM-DD' ('' = chưa nhập) — chỉ chế độ BE. */
  supplierInvoiceDate: string
}

let seq = 0
export const newKey = () => `k${++seq}`

export const itemQty = (it: ItemDraft) => (it.lots.length ? it.lots.reduce((s, l) => s + l.qty, 0) : it.qty)

/** Số dòng phiếu gửi BE (mỗi lô 1 dòng; hàng chưa có lô / không lô 1 dòng) — BE giới hạn 200. */
export const receiptLineCount = (items: ItemDraft[]) => items.reduce((n, i) => n + Math.max(1, i.lots.length), 0)

/** Trường còn thiếu của một lô (Excel cho phép để trống, người dùng bổ sung trên phiếu). Rỗng = đủ. */
export const lotMissing = (l: Pick<LotDraft, 'lotNumber' | 'mfgDate' | 'expDate'>): ('lot' | 'mfg' | 'exp')[] => [
  ...(l.lotNumber.trim() ? [] : ['lot' as const]), ...(l.mfgDate ? [] : ['mfg' as const]), ...(l.expDate ? [] : ['exp' as const]),
]

/**
 * Hai lô CÙNG số lô: ngày tương thích khi mỗi ngày bằng nhau hoặc có một bên để trống → gộp, lấy ngày có giá trị.
 * Hai bên đều có ngày mà khác nhau → null (xung đột); gộp xong mà HSD không sau NSX cũng null.
 */
export function mergeLotDates(a: Pick<LotDraft, 'mfgDate' | 'expDate'>, b: Pick<LotDraft, 'mfgDate' | 'expDate'>): { mfgDate: string; expDate: string } | null {
  if (a.mfgDate && b.mfgDate && a.mfgDate !== b.mfgDate) return null
  if (a.expDate && b.expDate && a.expDate !== b.expDate) return null
  const mfgDate = a.mfgDate || b.mfgDate
  const expDate = a.expDate || b.expDate
  if (mfgDate && expDate && expDate <= mfgDate) return null
  return { mfgDate, expDate }
}

/**
 * Gộp lô mới vào danh sách lô của dòng hàng. Trùng số lô (không phân biệt hoa thường): ngày tương thích (bằng nhau hoặc một bên trống, xem `mergeLotDates`) → cộng SL, lấy ngày có giá trị;
 * khác ngày (cả hai đều có) → bỏ qua và ghi số lô vào `conflicts` (BE cấm hai dòng cùng hàng + số lô).
 */
export function mergeLots(current: LotDraft[], add: Omit<LotDraft, 'key'>[]): { lots: LotDraft[]; conflicts: string[] } {
  const lots = current.map((l) => ({ ...l }))
  const conflicts: string[] = []
  for (const n of add) {
    // Lô chưa có số lô (Excel): luôn là lô riêng, không gộp / không báo trùng.
    const same = n.lotNumber.trim() ? lots.find((l) => l.lotNumber.trim().toLowerCase() === n.lotNumber.trim().toLowerCase()) : undefined
    if (!same) lots.push({ ...n, key: newKey() })
    else {
      const dates = mergeLotDates(same, n)
      if (dates) { same.mfgDate = dates.mfgDate; same.expDate = dates.expDate; same.qty += n.qty } else conflicts.push(n.lotNumber)
    }
  }
  return { lots, conflicts }
}

/** Dòng server (1 dòng = 1 lô) → dòng hàng: gom theo thuốc + ĐVT + đơn giá + giảm giá, giữ thứ tự gặp đầu. */
export function itemsFromDoc(doc: GoodsReceiptWithLines): ItemDraft[] {
  const map = new Map<string, ItemDraft>()
  for (const l of doc.lines) {
    const k = [l.drugId, l.unitId, l.unitCost, l.discount ?? 0].join('|')
    let it = map.get(k)
    if (!it) {
      it = { key: newKey(), drugId: l.drugId, unitId: l.unitId, qty: 0, unitCost: l.unitCost, discount: l.discount ?? 0, lots: [] }
      map.set(k, it)
    }
    if (l.lotNumber.trim()) {
      it.lots.push({ key: newKey(), lotNumber: l.lotNumber, mfgDate: l.mfgDate, expDate: l.expDate, qty: l.qty })
    } else it.qty += l.qty
  }
  return [...map.values()]
}

export function headerFromDoc(doc: GoodsReceiptWithLines | undefined, meId: string, openedAt: string): HeaderDraft {
  // Phiếu đã lưu: Tiền trả = Cần trả → coi như chưa sửa tay (tiếp tục theo tổng).
  const payNow = doc && doc.payNow !== doc.totalAmount ? doc.payNow : null
  return {
    receiverId: doc?.receiverId ?? doc?.createdBy ?? meId,
    // datetime-local; mac dinh = luc mo trang.
    receiptDate: doc ? receiptToLocalInput(doc.receiptDate) : openedAt,
    supplierId: doc?.supplierId ?? '',
    invoiceNo: doc?.invoiceNo ?? '',
    note: doc?.note ?? '',
    discountType: doc?.discountType ?? 'vnd',
    discountValue: doc?.discountValue ?? 0,
    expenses: (doc?.expenses ?? []).map(({ amount: _a, ...e }) => e),
    payNow,
    payMethod: doc?.payMethod ?? 'cash',
    itemNotes: doc?.itemNotes ?? {},
    vatAmount: doc?.vatAmount ?? 0,
    supplierInvoiceDate: doc?.supplierInvoiceDate?.slice(0, 10) ?? '',
  }
}

/**
 * Dòng hàng → dòng gửi server. Hàng không lô, hoặc hàng lô CHƯA nhập lô (Lưu tạm cho phép):
 * 1 dòng lô rỗng. Hàng có lô: mỗi lô 1 dòng.
 */
export function linesFromItems(items: ItemDraft[], tracksLots: (drugId: string) => boolean): GoodsReceiptLineInput[] {
  return items.flatMap((it) => {
    const base = { drugId: it.drugId, unitId: it.unitId, unitCost: it.unitCost, discount: it.discount }
    if (!tracksLots(it.drugId) || it.lots.length === 0) {
      return [{ ...base, qty: itemQty(it), lotNumber: '', mfgDate: '', expDate: '' }]
    }
    return it.lots.map((l) => ({ ...base, qty: l.qty, lotNumber: l.lotNumber.trim(), mfgDate: l.mfgDate, expDate: l.expDate }))
  })
}

/** Kiểm một lô ngay trong popup (server kiểm lại khi Hoàn thành). */
export function lotIssue(l: Pick<LotDraft, 'lotNumber' | 'mfgDate' | 'expDate' | 'qty'>): string | null {
  if (!l.lotNumber.trim()) return 'Nhập số lô'
  if (!l.mfgDate) return 'Nhập ngày sản xuất'
  if (!l.expDate) return 'Nhập hạn sử dụng'
  if (l.expDate <= l.mfgDate) return 'Hạn sử dụng phải sau ngày sản xuất'
  if (isExpired(l.expDate)) return 'Lô đã hết hạn, không thể nhập kho'
  if (!(l.qty > 0)) return 'Số lượng phải lớn hơn 0'
  return null
}
