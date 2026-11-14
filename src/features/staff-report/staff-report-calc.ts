import type { StaffReport, StaffReportRow } from '@/api/contract'
import { daysBetweenInclusive } from '@/lib/date-range'

/** BE `/reports/staff` nhận tối đa 92 ngày (sai → 1002). */
export const STAFF_REPORT_MAX_DAYS = 92

/** Lý do khoảng ngày không gửi được BE; null = hợp lệ. */
export function staffRangeIssue(from: string, to: string, today: string): string | null {
  if (!from || !to) return 'Chọn đủ Từ ngày và Đến ngày'
  if (from > to) return 'Từ ngày phải trước hoặc bằng Đến ngày'
  if (to > today) return 'Đến ngày không được sau hôm nay'
  if (daysBetweenInclusive(from, to) > STAFF_REPORT_MAX_DAYS) return `Khoảng ngày tối đa ${STAFF_REPORT_MAX_DAYS} ngày`
  return null
}

/** Tỉ lệ lãi gộp (%), null khi doanh thu ≤ 0 (như BE báo cáo doanh thu). */
export function marginPct(revenue: number, grossProfit: number): number | null {
  return revenue > 0 ? Math.round((grossProfit / revenue) * 1000) / 10 : null
}

/** `totals` BE không có giá vốn / lãi gộp → cộng từ từng nhân viên. */
export function profitTotals(r: StaffReport) {
  const cogs = r.byStaff.reduce((a, s) => a + s.cogs, 0)
  const grossProfit = r.byStaff.reduce((a, s) => a + s.grossProfit, 0)
  return { cogs, grossProfit, marginPct: marginPct(r.totals.revenue, grossProfit) }
}

export type StaffSortKey = 'revenue' | 'orderCount' | 'avgOrderValue' | 'grossProfit' | 'refundAmount' | 'cancelledCount'

/** Sắp giảm dần theo cột; hoà thì theo tên. Không đổi mảng gốc. */
export function sortStaff(rows: StaffReportRow[], key: StaffSortKey): StaffReportRow[] {
  return [...rows].sort((a, b) => b[key] - a[key] || a.staffName.localeCompare(b.staffName, 'vi'))
}

/** Tỉ trọng doanh thu (0–100) của một nhân viên; tổng ≤ 0 → 0. */
export function revenueShare(row: StaffReportRow, totalRevenue: number): number {
  return totalRevenue > 0 ? Math.max(0, (row.revenue / totalRevenue) * 100) : 0
}
