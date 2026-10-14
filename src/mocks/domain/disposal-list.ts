import { disposalSortSchema, disposalStatusSchema, type Disposal } from '@/api/contract'
import { localDay } from '@/mocks/lib/local-day'
import { matchesText } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'

/** Bộ lọc danh sách phiếu xuất hủy (đọc từ query string) — cột lọc trái KiotViet. */
export interface DisposalListFilter {
  branchOk: (branchId: string) => boolean
  code: string
  from: string
  to: string
  statuses: string[]
  createdBy: string[]
  issuerIds: string[]
  /** Tìm nâng cao (KiotViet): theo mã/tên hàng; theo số lô hoặc HSD dd/mm/yyyy. Rỗng = bỏ qua. */
  productQ: string
  lotQ: string
  /** 'code' | '-code' | 'disposedAt' | '-disposedAt'; mặc định -disposedAt. */
  sort: string
}

const list = (v: string | null) => (v ? v.split(',').filter(Boolean) : [])

export function readDisposalFilter(get: (k: string) => string | null, branchOk: (b: string) => boolean): DisposalListFilter {
  return {
    branchOk,
    code: get('code')?.trim() ?? '',
    from: get('from') ?? '',
    to: get('to') ?? '',
    statuses: list(get('statuses')).filter((s) => disposalStatusSchema.safeParse(s).success),
    createdBy: list(get('createdBy')),
    issuerIds: list(get('issuerIds')),
    productQ: get('productQ')?.trim() ?? '',
    lotQ: get('lotQ')?.trim() ?? '',
    sort: get('sort') ?? '-disposedAt',
  }
}

/** Rỗng = không lọc; có giá trị = phải nằm trong danh sách. */
const inList = (values: string[], v: string | undefined) => values.length === 0 || (!!v && values.includes(v))

const vnDate = (ymd: string) => ymd.split('-').reverse().join('/')

/** Phiếu có ít nhất một dòng khớp cả hai điều kiện tìm nâng cao (điều kiện rỗng = khớp). */
function hasMatchingLine(docId: string, productQ: string, lotQ: string): boolean {
  if (!productQ && !lotQ) return true
  return store.disposalLines.some((l) => {
    if (l.disposalId !== docId) return false
    const drug = store.drugs.find((d) => d.id === l.drugId)
    const lot = store.lots.find((x) => x.id === l.lotId)
    const productOk = !productQ || matchesText(drug?.code ?? '', productQ) || matchesText(drug?.name ?? '', productQ)
    const lotOk = !lotQ || matchesText(lot?.lotNumber ?? '', lotQ) || (!!lot && vnDate(lot.expDate).includes(lotQ))
    return productOk && lotOk
  })
}

export function filterDisposals(f: DisposalListFilter): Disposal[] {
  const desc = f.sort.startsWith('-')
  const key = disposalSortSchema.catch('disposedAt').parse(desc ? f.sort.slice(1) : f.sort)
  return store.disposals
    .filter((d) => f.branchOk(d.branchId))
    .filter((d) => !f.code || matchesText(d.code, f.code))
    // disposedAt là ISO UTC; so theo ngày LOCAL để "Hôm nay" khớp đồng hồ người dùng.
    .filter((d) => {
      const day = localDay(d.disposedAt)
      return (!f.from || day >= f.from) && (!f.to || day <= f.to)
    })
    .filter((d) => f.statuses.length === 0 || f.statuses.includes(d.status))
    .filter((d) => inList(f.createdBy, d.createdBy))
    .filter((d) => inList(f.issuerIds, d.issuerId))
    .filter((d) => hasMatchingLine(d.id, f.productQ, f.lotQ))
    .sort((a, b) => {
      const cmp = a[key].localeCompare(b[key]) || a.code.localeCompare(b.code)
      return desc ? -cmp : cmp
    })
}
