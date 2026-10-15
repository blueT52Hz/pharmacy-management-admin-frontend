import {
  supplierSortSchema,
  type GoodsReceipt,
  type SupplierListItem,
  type SupplierReceiptItem,
} from '@/api/contract'
import { DATE_PRESETS, datePresetRange, type DatePreset } from '@/lib/date-presets'
import { debtBySupplier } from '@/mocks/domain/supplier-debt'
import { localDay } from '@/mocks/lib/local-day'
import { matchesText } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'

/** Bộ lọc danh sách NCC (query string) — cột lọc trái KiotViet. */
export interface SupplierListFilter {
  /** Chi nhánh user xem được — chỉ phiếu nhập ở đó mới tính Tổng mua. */
  branchOk: (branchId: string) => boolean
  q: string
  /** Tìm theo ghi chú NCC. */
  note: string
  groupId: string
  status: 'active' | 'inactive' | 'all'
  purchaseMin: number | null
  purchaseMax: number | null
  debtMin: number | null
  debtMax: number | null
  /** Có quyền supplier_debt:view — không có thì nợ trả 0 và bỏ qua lọc nợ. */
  debtVisible: boolean
  /** Xem mọi chi nhánh (branch:access_all) — mới tính phiếu điều chỉnh nợ (chứng từ toàn chuỗi). */
  chainWide: boolean
  /** YYYY-MM-DD; rỗng = không chặn (toàn thời gian). */
  from: string
  to: string
  /** 'code' | 'name' | 'totalPurchase' | 'createdAt', tiền tố '-' = giảm dần. */
  sort: string
}

const num = (v: string | null) => {
  if (v === null || v.trim() === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** from/to có thì dùng; không thì đổi `period` (mốc nhanh) ra khoảng ngày; không có gì = toàn thời gian. */
function readRange(get: (k: string) => string | null): { from: string; to: string } {
  const from = get('from') ?? ''
  const to = get('to') ?? ''
  const period = get('period')
  if (from || to || !period || !DATE_PRESETS.includes(period as DatePreset)) return { from, to }
  return datePresetRange(period as DatePreset)
}

export function readSupplierFilter(
  get: (k: string) => string | null,
  branchOk: (b: string) => boolean,
  debtVisible: boolean,
  chainWide: boolean
): SupplierListFilter {
  const status = get('status')
  return {
    ...readRange(get),
    debtVisible,
    chainWide,
    debtMin: debtVisible ? num(get('debtMin')) : null,
    debtMax: debtVisible ? num(get('debtMax')) : null,
    branchOk,
    q: get('q')?.trim() ?? '',
    note: get('note')?.trim() ?? '',
    groupId: get('groupId') ?? '',
    status: status === 'inactive' || status === 'all' ? status : 'active',
    purchaseMin: num(get('purchaseMin')),
    purchaseMax: num(get('purchaseMax')),
    sort: get('sort') ?? '-createdAt',
  }
}

const dayOf = (d: string) => (d.length <= 10 ? d : localDay(d))

/** Phiếu nhập được tính Tổng mua: đã xác nhận, chi nhánh xem được, trong khoảng ngày. */
function countedReceipts(f: SupplierListFilter): GoodsReceipt[] {
  return store.goodsReceipts.filter(
    (r) =>
      r.status === 'confirmed' &&
      f.branchOk(r.branchId) &&
      (!f.from || dayOf(r.receiptDate) >= f.from) &&
      (!f.to || dayOf(r.receiptDate) <= f.to)
  )
}

const userName = (id: string) => store.users.find((u) => u.id === id)?.fullName ?? ''

export function listSuppliers(f: SupplierListFilter): { items: SupplierListItem[]; totalPurchase: number; currentDebt: number } {
  const debts = f.debtVisible ? debtBySupplier(f.branchOk, f.chainWide) : new Map<string, number>()
  const totals = new Map<string, number>()
  for (const r of countedReceipts(f)) totals.set(r.supplierId, (totals.get(r.supplierId) ?? 0) + r.totalAmount)
  const groupName = (id: string | null) => (id ? (store.supplierGroups.find((g) => g.id === id)?.name ?? null) : null)
  const desc = f.sort.startsWith('-')
  const key = supplierSortSchema.catch('createdAt').parse(desc ? f.sort.slice(1) : f.sort)

  const items = store.suppliers
    .filter((s) => f.status === 'all' || (f.status === 'active') === s.isActive)
    .filter((s) => !f.groupId || s.groupId === f.groupId)
    .filter((s) => !f.q || [s.code, s.name, s.phone].some((v) => matchesText(v, f.q)))
    // Tìm nâng cao "Theo ghi chú" (KiotViet) — kết hợp AND với ô mã/tên/SĐT.
    .filter((s) => !f.note || matchesText(s.note, f.note))
    .map((s) => ({
      ...s,
      groupName: groupName(s.groupId),
      createdByName: userName(s.createdBy),
      totalPurchase: totals.get(s.id) ?? 0,
      currentDebt: debts.get(s.id) ?? 0,
    }))
    .filter(
      (s) =>
        (f.purchaseMin === null || s.totalPurchase >= f.purchaseMin) &&
        (f.purchaseMax === null || s.totalPurchase <= f.purchaseMax) &&
        (f.debtMin === null || s.currentDebt >= f.debtMin) &&
        (f.debtMax === null || s.currentDebt <= f.debtMax)
    )
    .sort((a, b) => {
      const cmp = key === 'totalPurchase' || key === 'currentDebt' ? a[key] - b[key] : a[key].localeCompare(b[key], 'vi')
      return (desc ? -cmp : cmp) || a.code.localeCompare(b.code)
    })
  return {
    items,
    totalPurchase: items.reduce((t, s) => t + s.totalPurchase, 0),
    currentDebt: items.reduce((t, s) => t + s.currentDebt, 0),
  }
}

/** Tab "Lịch sử nhập hàng": mọi trạng thái, chi nhánh xem được, mới nhất trước. */
export function supplierReceipts(supplierId: string, branchOk: (b: string) => boolean): SupplierReceiptItem[] {
  return store.goodsReceipts
    .filter((r) => r.supplierId === supplierId && branchOk(r.branchId))
    .sort((a, b) => b.receiptDate.localeCompare(a.receiptDate) || b.code.localeCompare(a.code))
    .map((r) => ({
      id: r.id,
      code: r.code,
      receiptDate: r.receiptDate,
      at: r.confirmedAt ?? r.receiptDate,
      branchName: store.branches.find((b) => b.id === r.branchId)?.name ?? r.branchId,
      createdByName: userName(r.createdBy),
      totalAmount: r.totalAmount,
      status: r.status,
    }))
}
