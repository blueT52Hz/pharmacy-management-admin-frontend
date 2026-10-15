import { purchaseReturnSortSchema, purchaseReturnStatusSchema, type PurchaseReturn } from '@/api/contract'
import { localDay } from '@/mocks/lib/local-day'
import { matchesText } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'

/** Bộ lọc danh sách phiếu trả hàng nhập (query string) — cột lọc trái + tìm nâng cao KiotViet. */
export interface PurchaseReturnListFilter {
  branchOk: (branchId: string) => boolean
  code: string
  from: string
  to: string
  statuses: string[]
  createdBy: string[]
  returnerIds: string[]
  expenseTypeIds: string[]
  productQ: string
  supplierQ: string
  noteQ: string
  receiptQ: string
  /** 'code' | '-code' | 'returnedAt' | '-returnedAt'; mặc định -returnedAt. */
  sort: string
}

const list = (v: string | null) => (v ? v.split(',').filter(Boolean) : [])

/** Rỗng = không lọc; có giá trị = phải nằm trong danh sách. */
const inList = (values: string[], v: string | undefined) => values.length === 0 || (!!v && values.includes(v))

export function readPurchaseReturnFilter(
  get: (k: string) => string | null,
  branchOk: (b: string) => boolean
): PurchaseReturnListFilter {
  return {
    branchOk,
    code: get('code')?.trim() ?? '',
    from: get('from') ?? '',
    to: get('to') ?? '',
    statuses: list(get('statuses')).filter((s) => purchaseReturnStatusSchema.safeParse(s).success),
    createdBy: list(get('createdBy')),
    returnerIds: list(get('returnerIds')),
    expenseTypeIds: list(get('expenseTypeIds')),
    productQ: get('productQ')?.trim() ?? '',
    supplierQ: get('supplierQ')?.trim() ?? '',
    noteQ: get('noteQ')?.trim() ?? '',
    receiptQ: get('receiptQ')?.trim() ?? '',
    sort: get('sort') ?? '-returnedAt',
  }
}

/** Phiếu có ít nhất một dòng khớp mã/tên hàng. */
function hasProduct(docId: string, q: string): boolean {
  if (!q) return true
  return store.purchaseReturnLines.some((l) => {
    if (l.returnId !== docId) return false
    const drug = store.drugs.find((d) => d.id === l.drugId)
    return matchesText(drug?.code ?? '', q) || matchesText(drug?.name ?? '', q)
  })
}

function supplierMatches(supplierId: string, q: string): boolean {
  if (!q) return true
  const s = store.suppliers.find((x) => x.id === supplierId)
  return !!s && (matchesText(s.code, q) || matchesText(s.name, q))
}

function receiptMatches(receiptId: string | undefined, q: string): boolean {
  if (!q) return true
  const code = receiptId ? store.goodsReceipts.find((r) => r.id === receiptId)?.code : undefined
  return !!code && matchesText(code, q)
}

export function filterPurchaseReturns(f: PurchaseReturnListFilter): PurchaseReturn[] {
  const desc = f.sort.startsWith('-')
  const key = purchaseReturnSortSchema.catch('returnedAt').parse(desc ? f.sort.slice(1) : f.sort)
  return store.purchaseReturns
    .filter((d) => f.branchOk(d.branchId))
    .filter((d) => !f.code || matchesText(d.code, f.code))
    // returnedAt là ISO UTC; so theo ngày LOCAL để "Hôm nay" khớp đồng hồ người dùng.
    .filter((d) => {
      const day = localDay(d.returnedAt)
      return (!f.from || day >= f.from) && (!f.to || day <= f.to)
    })
    .filter((d) => f.statuses.length === 0 || f.statuses.includes(d.status))
    .filter((d) => inList(f.createdBy, d.createdBy))
    .filter((d) => inList(f.returnerIds, d.returnerId))
    .filter((d) => f.expenseTypeIds.length === 0 || d.refundExpenses.some((e) => f.expenseTypeIds.includes(e.expenseTypeId)))
    .filter((d) => hasProduct(d.id, f.productQ))
    .filter((d) => supplierMatches(d.supplierId, f.supplierQ))
    .filter((d) => !f.noteQ || matchesText(d.note ?? '', f.noteQ))
    .filter((d) => receiptMatches(d.goodsReceiptId, f.receiptQ))
    .sort((a, b) => {
      const cmp = a[key].localeCompare(b[key]) || a.code.localeCompare(b.code)
      return desc ? -cmp : cmp
    })
}
