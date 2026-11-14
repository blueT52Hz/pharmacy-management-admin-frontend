import { describe, expect, it } from 'vitest'
import { staffReportSchema } from '@/api/contract'
import { marginPct, profitTotals, revenueShare, sortStaff, staffRangeIssue } from './staff-report-calc'

// Dạng giống BE thật (dev 12/10–11/11): một NV chỉ có huỷ/hoàn, doanh thu 0.
const report = staffReportSchema.parse({
  totals: { orderCount: 696, revenue: 81112000, cancelledCount: 11, refundAmount: 930500 },
  byStaff: [
    { staffId: 'a', staffName: 'Quản trị viên', branchName: null, orderCount: 696, revenue: 81112000, avgOrderValue: 116540, cancelledCount: 9, refundAmount: 890500, cogs: 66194534, grossProfit: 14917466 },
    { staffId: 'b', staffName: 'Super Admin', branchName: null, orderCount: 0, revenue: 0, avgOrderValue: 0, cancelledCount: 2, refundAmount: 40000, cogs: 0, grossProfit: 0 },
  ],
})

describe('báo cáo nhân viên', () => {
  it('khoảng ngày: tối đa 92 ngày, không tương lai, không đảo', () => {
    expect(staffRangeIssue('2026-08-12', '2026-11-11', '2026-11-11')).toBeNull() // 92 ngày
    expect(staffRangeIssue('2026-08-11', '2026-11-11', '2026-11-11')).toMatch(/92/)
    expect(staffRangeIssue('2026-11-10', '2026-11-12', '2026-11-11')).toMatch(/sau hôm nay/)
    expect(staffRangeIssue('2026-11-11', '2026-11-01', '2026-11-11')).toMatch(/trước/)
  })

  it('cộng giá vốn / lãi gộp từ từng nhân viên; tỉ lệ null khi doanh thu ≤ 0', () => {
    expect(profitTotals(report)).toEqual({ cogs: 66194534, grossProfit: 14917466, marginPct: 18.4 })
    expect(marginPct(0, 0)).toBeNull()
  })

  it('sắp giảm dần theo cột, tỉ trọng doanh thu', () => {
    expect(sortStaff(report.byStaff, 'cancelledCount').map((s) => s.staffId)).toEqual(['a', 'b'])
    expect(sortStaff(report.byStaff, 'refundAmount')[0].staffId).toBe('a')
    expect(revenueShare(report.byStaff[0], report.totals.revenue)).toBe(100)
    expect(revenueShare(report.byStaff[1], 0)).toBe(0)
  })
})
