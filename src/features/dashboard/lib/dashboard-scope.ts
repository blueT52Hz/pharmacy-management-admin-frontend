import type { InTransitRow, InventoryReport, SalesReport } from '@/api/contract'
import type { ExpiryBranchCount } from '@/api/hooks/use-live-stock'
import type { BranchViewScope } from '@/hooks/use-branch-view-scope'

type BranchRef = { id: string; name: string }

/** Đang ở Toàn chuỗi (đã xác định phạm vi). */
export const isChainScope = (scope: BranchViewScope) => scope.ready && scope.branchId === null

/** Nhãn phạm vi ("Toàn chuỗi (3 chi nhánh)" hoặc tên chi nhánh) — nay chỉ dùng trong mô tả các thẻ Analytics. */
export function scopeLabel(scope: BranchViewScope, branches: readonly BranchRef[]): string {
  if (!scope.ready) return 'Đang xác định chi nhánh'
  if (scope.branchId === null) return `Toàn chuỗi (${branches.length} chi nhánh)`
  return branches.find((b) => b.id === scope.branchId)?.name ?? 'Chi nhánh đang chọn'
}

/** `branchIds` gửi /reports: chi nhánh đang xem; Toàn chuỗi = không gửi (BE gộp mọi chi nhánh). */
export const scopeBranchIds = (scope: BranchViewScope): string[] | undefined =>
  scope.branchId ? [scope.branchId] : undefined

/** Phụ đề trang Tổng quan theo phạm vi — Toàn chuỗi không được ghi "chi nhánh đang chọn". */
export function dashboardDescription(scope: BranchViewScope): string {
  return isChainScope(scope)
    ? 'Tình hình vận hành toàn chuỗi: số gộp mọi chi nhánh, kèm bảng theo từng chi nhánh'
    : 'Tình hình vận hành của chi nhánh đang chọn'
}

export interface BranchBreakdownRow {
  branchId: string
  branchName: string
  expired: number
  critical: number
  /** Hàng đang chuyển TỚI chi nhánh (đơn vị gốc). */
  incomingQty: number
  /** undefined = không có số (không có quyền báo cáo / chưa tải). */
  revenue?: number
  orderCount?: number
  stockValue?: number
}

/**
 * Bảng "Theo chi nhánh" của Tổng quan ở Toàn chuỗi: mỗi chi nhánh đang hoạt động một dòng, ghép số từ các nguồn đã
 * tải (cận hạn, hàng đi đường, doanh thu, tồn kho). Chi nhánh không có số ở một nguồn = 0 (nguồn có tải) hoặc
 * undefined (nguồn không tải). Chi nhánh ĐÃ NGỪNG mà còn số ở nguồn nào (BE tính cả) → thêm dòng cuối, tên ghi
 * "(ngừng)" — để tổng bảng khớp tổng thẻ.
 */
export function buildBranchBreakdown(input: {
  branches: readonly BranchRef[]
  /** Mọi chi nhánh (kể cả đã ngừng) — chỉ để lấy tên cho dòng chi nhánh ngừng (hàng đi đường không kèm tên). */
  allBranches?: readonly BranchRef[]
  expiry: readonly ExpiryBranchCount[]
  inTransit: readonly InTransitRow[]
  sales?: Pick<SalesReport, 'byBranch'>
  inventory?: Pick<InventoryReport, 'byBranch'>
}): BranchBreakdownRow[] {
  const expiry = new Map(input.expiry.map((r) => [r.branchId, r]))
  const incoming = new Map<string, number>()
  for (const r of input.inTransit) incoming.set(r.toBranchId, (incoming.get(r.toBranchId) ?? 0) + r.qtyInBase)
  const sales = new Map(input.sales?.byBranch.map((r) => [r.branchId, r]))
  const stock = new Map(input.inventory?.byBranch.map((r) => [r.branchId, r]))
  // Chi nhánh có số nhưng không nằm trong danh sách đang hoạt động (đã ngừng).
  const names = new Map<string, string>()
  for (const b of input.allBranches ?? []) names.set(b.id, b.name)
  for (const r of [...input.expiry, ...(input.sales?.byBranch ?? []), ...(input.inventory?.byBranch ?? [])])
    names.set(r.branchId, r.branchName)
  const active = new Set(input.branches.map((b) => b.id))
  const extraIds = [
    ...new Set([...expiry.keys(), ...incoming.keys(), ...sales.keys(), ...stock.keys()]),
  ].filter((id) => !active.has(id))
  const rowBranches: BranchRef[] = [
    ...input.branches,
    ...extraIds.map((id) => ({ id, name: `${names.get(id) ?? 'Chi nhánh khác'} (ngừng)` })),
  ]
  return rowBranches.map((b) => ({
    branchId: b.id,
    branchName: b.name,
    expired: expiry.get(b.id)?.expired ?? 0,
    critical: expiry.get(b.id)?.critical ?? 0,
    incomingQty: incoming.get(b.id) ?? 0,
    revenue: input.sales ? (sales.get(b.id)?.revenue ?? 0) : undefined,
    orderCount: input.sales ? (sales.get(b.id)?.orderCount ?? 0) : undefined,
    stockValue: input.inventory ? (stock.get(b.id)?.estimatedValue ?? 0) : undefined,
  }))
}
