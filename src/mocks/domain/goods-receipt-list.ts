import { goodsReceiptSortSchema, goodsReceiptStatusSchema, type GoodsReceipt } from '@/api/contract'
import { localDay } from '@/mocks/lib/local-day'
import { matchesText } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'

/** Bộ lọc danh sách phiếu nhập (query string) — cột lọc trái + tìm nâng cao KiotViet. Rỗng = bỏ qua. */
export interface GoodsReceiptListFilter {
  branchOk: (branchId: string) => boolean
  code: string
  /** YYYY-MM-DD theo Ngày nhập (receiptDate). */
  from: string
  to: string
  statuses: string[]
  createdBy: string[]
  receiverIds: string[]
  invoiceNo: string
  /** Phiếu có ít nhất một chi phí thuộc các loại này. */
  expenseTypeIds: string[]
  productQ: string
  supplierQ: string
  lotQ: string
  noteQ: string
  itemNoteQ: string
  sort: string
}

const list = (v: string | null) => (v ? v.split(',').filter(Boolean) : [])
const text = (v: string | null) => v?.trim() ?? ''

export function readGoodsReceiptFilter(get: (k: string) => string | null, branchOk: (b: string) => boolean): GoodsReceiptListFilter {
  return {
    branchOk,
    code: text(get('code')),
    from: get('from') ?? '',
    to: get('to') ?? '',
    statuses: list(get('statuses')).filter((s) => goodsReceiptStatusSchema.safeParse(s).success),
    createdBy: list(get('createdBy')),
    receiverIds: list(get('receiverIds')),
    invoiceNo: text(get('invoiceNo')),
    expenseTypeIds: list(get('expenseTypeIds')),
    productQ: text(get('productQ')),
    supplierQ: text(get('supplierQ')),
    lotQ: text(get('lotQ')),
    noteQ: text(get('noteQ')),
    itemNoteQ: text(get('itemNoteQ')),
    sort: get('sort') ?? '-receiptDate',
  }
}

const inList = (values: string[], v: string | undefined) => values.length === 0 || (!!v && values.includes(v))
const vnDate = (ymd: string) => ymd.split('-').reverse().join('/')

/** Khớp ghi chú phiếu (noteQ), ghi chú hàng (itemNoteQ) và có dòng khớp mã/tên hàng, lô/HSD (rỗng = khớp). */
function linesMatch(r: GoodsReceipt, productQ: string, lotQ: string, noteQ: string, itemNoteQ: string): boolean {
  if (noteQ && !matchesText(r.note ?? '', noteQ)) return false
  if (itemNoteQ && !Object.values(r.itemNotes ?? {}).some((n) => matchesText(n, itemNoteQ))) return false
  if (!productQ && !lotQ) return true
  const lines = store.goodsReceiptLines.filter((l) => l.receiptId === r.id)
  return lines.some((l) => {
    const drug = store.drugs.find((d) => d.id === l.drugId)
    const productOk = !productQ || matchesText(drug?.code ?? '', productQ) || matchesText(drug?.name ?? '', productQ)
    const lotOk = !lotQ || matchesText(l.lotNumber, lotQ) || (!!l.expDate && vnDate(l.expDate).includes(lotQ))
    return productOk && lotOk
  })
}

/** receiptDate → 'YYYY-MM-DD' theo giờ máy (phiếu cũ đã là ngày). */
const dayOf = (d: string) => (d.length <= 10 ? d : localDay(d))

export function filterGoodsReceipts(f: GoodsReceiptListFilter): GoodsReceipt[] {
  const desc = f.sort.startsWith('-')
  const key = goodsReceiptSortSchema.catch('receiptDate').parse(desc ? f.sort.slice(1) : f.sort)
  const supplierOk = (id: string) => {
    if (!f.supplierQ) return true
    const s = store.suppliers.find((x) => x.id === id)
    return !!s && (matchesText(s.code, f.supplierQ) || matchesText(s.name, f.supplierQ))
  }
  return store.goodsReceipts
    .filter((r) => f.branchOk(r.branchId))
    .filter((r) => !f.code || matchesText(r.code, f.code))
    .filter((r) => (!f.from || dayOf(r.receiptDate) >= f.from) && (!f.to || dayOf(r.receiptDate) <= f.to))
    .filter((r) => f.statuses.length === 0 || f.statuses.includes(r.status))
    .filter((r) => inList(f.createdBy, r.createdBy))
    .filter((r) => inList(f.receiverIds, r.receiverId ?? r.createdBy))
    .filter((r) => !f.invoiceNo || matchesText(r.invoiceNo ?? '', f.invoiceNo))
    .filter((r) => f.expenseTypeIds.length === 0 || (r.expenses ?? []).some((e) => f.expenseTypeIds.includes(e.expenseTypeId)))
    .filter((r) => supplierOk(r.supplierId))
    .filter((r) => linesMatch(r, f.productQ, f.lotQ, f.noteQ, f.itemNoteQ))
    .sort((a, b) => {
      const cmp = a[key].localeCompare(b[key]) || a.code.localeCompare(b.code)
      return desc ? -cmp : cmp
    })
}
