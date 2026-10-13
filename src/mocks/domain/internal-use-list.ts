import { internalUseSortSchema, internalUseStatusSchema, type InternalUse } from '@/api/contract'
import { localDay } from '@/mocks/lib/local-day'
import { matchesText } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'

/** Bộ lọc danh sách phiếu xuất dùng nội bộ (đọc từ query string) — cột lọc trái KiotViet. */
export interface InternalUseListFilter {
  branchOk: (branchId: string) => boolean
  code: string
  from: string
  to: string
  statuses: string[]
  createdBy: string[]
  issuerIds: string[]
  typeIds: string[]
  receiverIds: string[]
  /** 'code' | '-code' | 'usedAt' | '-usedAt'; mặc định -usedAt. */
  sort: string
}

const list = (v: string | null) => (v ? v.split(',').filter(Boolean) : [])

export function readInternalUseFilter(get: (k: string) => string | null, branchOk: (b: string) => boolean): InternalUseListFilter {
  return {
    branchOk,
    code: get('code')?.trim() ?? '',
    from: get('from') ?? '',
    to: get('to') ?? '',
    statuses: list(get('statuses')).filter((s) => internalUseStatusSchema.safeParse(s).success),
    createdBy: list(get('createdBy')),
    issuerIds: list(get('issuerIds')),
    typeIds: list(get('typeIds')),
    receiverIds: list(get('receiverIds')),
    sort: get('sort') ?? '-usedAt',
  }
}

/** Rỗng = không lọc; có giá trị = phải nằm trong danh sách. */
const inList = (values: string[], v: string | undefined) => values.length === 0 || (!!v && values.includes(v))

export function filterInternalUses(f: InternalUseListFilter): InternalUse[] {
  const desc = f.sort.startsWith('-')
  const key = internalUseSortSchema.catch('usedAt').parse(desc ? f.sort.slice(1) : f.sort)
  return store.internalUses
    .filter((d) => f.branchOk(d.branchId))
    .filter((d) => !f.code || matchesText(d.code, f.code))
    // usedAt là ISO UTC; so theo ngày LOCAL để "Hôm nay" khớp đồng hồ người dùng.
    .filter((d) => {
      const day = localDay(d.usedAt)
      return (!f.from || day >= f.from) && (!f.to || day <= f.to)
    })
    .filter((d) => f.statuses.length === 0 || f.statuses.includes(d.status))
    .filter((d) => inList(f.createdBy, d.createdBy))
    .filter((d) => inList(f.issuerIds, d.issuerId))
    .filter((d) => inList(f.typeIds, d.typeId))
    .filter((d) => inList(f.receiverIds, d.receiverId))
    .sort((a, b) => {
      const cmp = a[key].localeCompare(b[key]) || a.code.localeCompare(b.code)
      return desc ? -cmp : cmp
    })
}
