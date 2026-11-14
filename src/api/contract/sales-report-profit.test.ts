import { describe, expect, it } from 'vitest'
import { salesReportSchema } from './report'

const base = {
  totalRevenue: 500000,
  orderCount: 1,
  avgOrderValue: 500000,
  daily: [{ date: '2026-11-10', revenue: 500000, orders: 1 }],
  byBranch: [{ branchId: 'b1', branchName: 'CN 1', revenue: 500000, orderCount: 1 }],
  topDrugs: [{ drugId: 'd1', drugName: 'Thuốc A', qtyInBase: 10, revenue: 500000 }],
}

describe('salesReportSchema — lãi gộp', () => {
  it('BE cũ / mock không có lãi gộp vẫn hợp lệ', () => {
    const r = salesReportSchema.parse(base)
    expect(r.grossProfit).toBeUndefined()
  })

  it('đọc đủ trường lãi gộp, kể cả lãi âm và tỉ lệ null', () => {
    const r = salesReportSchema.parse({
      ...base,
      totalCogs: 350000,
      grossProfit: 150000,
      grossMarginPct: 30,
      daily: [{ ...base.daily[0], cogs: 350000, grossProfit: 150000 }],
      byBranch: [{ ...base.byBranch[0], cogs: 600000, grossProfit: -100000, grossMarginPct: -20 }],
      topDrugs: [{ ...base.topDrugs[0], revenue: 0, cogs: 0, grossProfit: 0, grossMarginPct: null }],
    })
    expect(r.grossMarginPct).toBe(30)
    expect(r.daily[0].grossProfit).toBe(150000)
    expect(r.byBranch[0].grossProfit).toBe(-100000)
    expect(r.topDrugs[0].grossMarginPct).toBeNull()
  })
})
