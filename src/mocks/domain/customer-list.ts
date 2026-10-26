import {
  customerSortSchema,
  type CustomerListItem,
  type CustomerListPage,
  type CustomerOrderItem,
  type SalesOrder,
} from '@/api/contract'
import { DATE_PRESETS, datePresetRange, type DatePreset } from '@/lib/date-presets'
import { customerDebtMap } from '@/mocks/domain/customer-debt'
import { dayMonthInRange } from '@/mocks/lib/day-month-range'
import { localDay } from '@/mocks/lib/local-day'
import { matchesText } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'

type Range = { from: string; to: string }

/** Bộ lọc danh sách KH (query string) — cột lọc trái KiotViet. */
export interface CustomerListFilter {
  /** Chi nhánh user xem được — chỉ hoá đơn ở đó mới tính Tổng bán. */
  branchOk: (branchId: string) => boolean
  /** Lọc KH theo chi nhánh tạo — chỉ khi bật "Quản lý KH theo chi nhánh"; tắt thì luôn true. */
  customerBranchOk: (branchId: string) => boolean
  /** Có quyền customer-debt:read — không có thì bỏ qua lọc nợ. */
  debtVisible: boolean
  q: string
  groupId: string
  createdBy: string
  type: '' | 'individual' | 'company'
  gender: '' | 'male' | 'female'
  province: string
  status: 'active' | 'inactive' | 'all'
  created: Range
  birthday: Range
  lastTx: Range
  /** Khoảng thời gian tính Tổng bán. */
  sales: Range
  salesMin: number | null
  salesMax: number | null
  debtMin: number | null
  debtMax: number | null
  /** 'code' | 'name' | 'totalSales' | 'currentDebt' | 'createdAt', tiền tố '-' = giảm dần. */
  sort: string
}

const num = (v: string | null) => {
  if (v === null || v.trim() === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** `<p>From`/`<p>To` có thì dùng; không thì đổi preset `<p>` ra khoảng; không có gì = toàn thời gian. */
function readRange(get: (k: string) => string | null, p: string): Range {
  const from = get(`${p}From`) ?? ''
  const to = get(`${p}To`) ?? ''
  const preset = get(p)
  if (from || to || !preset || !DATE_PRESETS.includes(preset as DatePreset)) return { from, to }
  return datePresetRange(preset as DatePreset)
}

const oneOf = <T extends string>(v: string | null, allowed: readonly T[]): T | '' =>
  allowed.includes(v as T) ? (v as T) : ''

export function readCustomerFilter(
  get: (k: string) => string | null,
  branchOk: (b: string) => boolean,
  debtVisible: boolean
): CustomerListFilter {
  const status = get('status')
  // `branchIds`: rỗng / 'all' = mọi chi nhánh user truy cập được; còn lại = id phân cách dấu phẩy.
  const raw = get('branchIds') ?? ''
  const picked = raw && raw !== 'all' ? raw.split(',').filter(Boolean) : null
  const customerBranchOk = (b: string) =>
    !store.settings.customerByBranch || (branchOk(b) && (!picked || picked.includes(b)))
  return {
    branchOk,
    customerBranchOk,
    debtVisible,
    q: get('q')?.trim() ?? '',
    groupId: get('groupId') ?? '',
    createdBy: get('createdBy') ?? '',
    type: oneOf(get('type'), ['individual', 'company'] as const),
    gender: oneOf(get('gender'), ['male', 'female'] as const),
    province: get('province') ?? '',
    status: status === 'inactive' || status === 'all' ? status : 'active',
    created: readRange(get, 'created'),
    birthday: readRange(get, 'birthday'),
    lastTx: readRange(get, 'lastTx'),
    sales: readRange(get, 'sales'),
    salesMin: num(get('salesMin')),
    salesMax: num(get('salesMax')),
    debtMin: debtVisible ? num(get('debtMin')) : null,
    debtMax: debtVisible ? num(get('debtMax')) : null,
    sort: get('sort') ?? '-createdAt',
  }
}

const inRange = (day: string, r: Range) => (!r.from || day >= r.from) && (!r.to || day <= r.to)
const isOpen = (r: Range) => !r.from && !r.to
const userName = (id: string) => store.users.find((u) => u.id === id)?.fullName ?? ''

/** Hoá đơn tính Tổng bán / giao dịch cuối: đã hoàn tất, chi nhánh xem được. */
const countedOrders = (f: CustomerListFilter): SalesOrder[] =>
  store.salesOrders.filter((o) => o.customerId && o.status === 'completed' && f.branchOk(o.branchId))

export function listCustomers(f: CustomerListFilter): {
  items: CustomerListItem[]
  summary: CustomerListPage['summary']
} {
  const sales = new Map<string, number>()
  const lastTx = new Map<string, string>()
  const debts = customerDebtMap()
  for (const o of countedOrders(f)) {
    const id = o.customerId as string
    if (inRange(localDay(o.soldAt), f.sales)) sales.set(id, (sales.get(id) ?? 0) + o.total)
    if ((lastTx.get(id) ?? '') < o.soldAt) lastTx.set(id, o.soldAt)
  }
  // Khu vực giao hàng: KH khớp nếu có ít nhất một địa chỉ nhận hàng ở tỉnh đó.
  const provincesOf = (id: string) =>
    store.customerAddresses.filter((a) => a.customerId === id).map((a) => a.province)
  const groupName = (id: string | null) => (id ? (store.customerGroups.find((g) => g.id === id)?.name ?? null) : null)
  const desc = f.sort.startsWith('-')
  const key = customerSortSchema.catch('createdAt').parse(desc ? f.sort.slice(1) : f.sort)

  const branchName = (id: string) => store.branches.find((b) => b.id === id)?.name ?? id
  const items = store.customers
    .filter((c) => f.customerBranchOk(c.branchId))
    .filter((c) => f.status === 'all' || (f.status === 'active') === c.isActive)
    .filter((c) => !f.groupId || c.groupId === f.groupId)
    .filter((c) => !f.createdBy || c.createdBy === f.createdBy)
    .filter((c) => !f.type || c.type === f.type)
    .filter((c) => !f.gender || c.gender === f.gender)
    .filter((c) => !f.province || provincesOf(c.id).includes(f.province))
    .filter((c) => !f.q || [c.code, c.name, c.phone].some((v) => matchesText(v, f.q)))
    .filter((c) => isOpen(f.created) || inRange(localDay(c.createdAt), f.created))
    // KH chưa có ngày sinh bị loại khi đang lọc Sinh nhật.
    .filter((c) => isOpen(f.birthday) || (!!c.birthday && dayMonthInRange(c.birthday, f.birthday.from, f.birthday.to)))
    .map((c) => {
      const totalSales = sales.get(c.id) ?? 0
      return {
        ...c,
        groupName: groupName(c.groupId),
        createdByName: userName(c.createdBy),
        branchName: branchName(c.branchId),
        totalSales,
        // Chưa có trả hàng bán — sau này trừ trả hàng tại đây.
        totalSalesNet: totalSales,
        // Không có quyền xem nợ → 0 (đúng như contract mô tả).
        currentDebt: f.debtVisible ? (debts.get(c.id) ?? 0) : 0,
        lastTransactionAt: lastTx.get(c.id) ?? null,
      }
    })
    .filter((c) => isOpen(f.lastTx) || (!!c.lastTransactionAt && inRange(localDay(c.lastTransactionAt), f.lastTx)))
    .filter(
      (c) =>
        (f.salesMin === null || c.totalSales >= f.salesMin) &&
        (f.salesMax === null || c.totalSales <= f.salesMax) &&
        (f.debtMin === null || c.currentDebt >= f.debtMin) &&
        (f.debtMax === null || c.currentDebt <= f.debtMax)
    )
    .sort((a, b) => {
      const cmp =
        key === 'totalSales' || key === 'currentDebt' ? a[key] - b[key] : a[key].localeCompare(b[key], 'vi')
      return (desc ? -cmp : cmp) || a.code.localeCompare(b.code)
    })
  const sum = (k: 'currentDebt' | 'totalSales' | 'totalSalesNet') => items.reduce((t, c) => t + c[k], 0)
  return {
    items,
    summary: { currentDebt: sum('currentDebt'), totalSales: sum('totalSales'), totalSalesNet: sum('totalSalesNet') },
  }
}

/** Tab "Lịch sử bán hàng": mọi trạng thái trừ nháp, chi nhánh xem được, mới nhất trước. */
export function customerOrders(customerId: string, branchOk: (b: string) => boolean): CustomerOrderItem[] {
  return store.salesOrders
    .filter((o) => o.customerId === customerId && o.status !== 'draft' && branchOk(o.branchId))
    .sort((a, b) => b.soldAt.localeCompare(a.soldAt) || b.code.localeCompare(a.code))
    .map((o) => ({
      id: o.id,
      code: o.code,
      soldAt: o.soldAt,
      branchName: store.branches.find((b) => b.id === o.branchId)?.name ?? o.branchId,
      createdByName: userName(o.createdBy),
      total: o.total,
      status: o.status,
    }))
}
