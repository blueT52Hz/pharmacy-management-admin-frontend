import { stockCountSortSchema, stockCountStatusSchema, type StockCount } from '@/api/contract'
import { matchesText } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'
import { linesOfCount } from './stock-count-view'

/** Bộ lọc danh sách phiếu kiểm kho (đọc từ query string). */
export interface StockCountListFilter {
  branchIds: (branchId: string) => boolean
  code: string
  /** Mã / tên hàng có trong phiếu (KiotViet "Theo mã, tên hàng"). */
  product: string
  /** Số lô / HSD (dd/MM/yyyy hoặc yyyy-MM-dd) có trong phiếu (KiotViet "Theo lô, hạn sử dụng"). */
  lot: string
  from: string
  to: string
  statuses: string[]
  createdBy: string[]
  /** 'code' | '-code' | 'countDate' | '-countDate' | 'completedAt' | '-completedAt'; mặc định -countDate. */
  sort: string
}

const list = (v: string | null) => (v ? v.split(',').filter(Boolean) : [])

export function readListFilter(get: (k: string) => string | null, branchOk: (b: string) => boolean): StockCountListFilter {
  return {
    branchIds: branchOk,
    code: get('code')?.trim() ?? '',
    product: get('product')?.trim() ?? '',
    lot: get('lot')?.trim() ?? '',
    from: get('from') ?? '',
    to: get('to') ?? '',
    statuses: list(get('statuses')).filter((s) => stockCountStatusSchema.safeParse(s).success),
    createdBy: list(get('createdBy')),
    sort: get('sort') ?? '-countDate',
  }
}

/** 'YYYY-MM-DD' theo giờ máy. */
function localDay(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Phiếu có dòng nào thoả `match` (theo thuốc + lô của dòng). */
function anyLine(c: StockCount, match: (drugId: string, lotId: string) => boolean) {
  return linesOfCount(c.id).some((l) => match(l.drugId, l.lotId))
}

const productMatch = (q: string) => (drugId: string) => {
  const d = store.drugs.find((x) => x.id === drugId)
  return !!d && (matchesText(d.code, q) || matchesText(d.name, q))
}

const lotMatch = (q: string) => (_: string, lotId: string) => {
  const lot = store.lots.find((x) => x.id === lotId)
  if (!lot) return false
  const vnExp = lot.expDate.split('-').reverse().join('/')
  return matchesText(lot.lotNumber, q) || lot.expDate.includes(q) || vnExp.includes(q)
}

export function filterStockCounts(f: StockCountListFilter): StockCount[] {
  const desc = f.sort.startsWith('-')
  const key = stockCountSortSchema.catch('countDate').parse(desc ? f.sort.slice(1) : f.sort)
  const byProduct = f.product ? productMatch(f.product) : null
  const byLot = f.lot ? lotMatch(f.lot) : null
  return store.stockCounts
    .filter((c) => f.branchIds(c.branchId))
    .filter((c) => !f.code || matchesText(c.code, f.code))
    // countDate là ISO UTC; so theo ngày LOCAL để "Hôm nay" khớp đồng hồ người dùng.
    .filter((c) => {
      const day = localDay(c.countDate)
      return (!f.from || day >= f.from) && (!f.to || day <= f.to)
    })
    .filter((c) => f.statuses.length === 0 || f.statuses.includes(c.status))
    .filter((c) => f.createdBy.length === 0 || f.createdBy.includes(c.createdBy))
    .filter((c) => !byProduct || anyLine(c, byProduct))
    .filter((c) => !byLot || anyLine(c, byLot))
    .sort((a, b) => {
      // Phiếu chưa cân bằng (không có completedAt) luôn xếp cuối.
      const av = a[key] ?? ''
      const bv = b[key] ?? ''
      if (!av !== !bv) return av ? -1 : 1
      const cmp = av.localeCompare(bv) || a.code.localeCompare(b.code)
      return desc ? -cmp : cmp
    })
}
