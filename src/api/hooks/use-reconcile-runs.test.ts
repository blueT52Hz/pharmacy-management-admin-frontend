import { describe, expect, it } from 'vitest'
import { isDailyMismatch, previousDayIso, reconcileRangeIssue, reconcileRunSchema } from './use-reconcile-runs'

describe('reconcileRangeIssue (chạy đối soát tay)', () => {
  const today = '2026-11-05'
  it('chặn khoảng sai theo luật BE', () => {
    expect(reconcileRangeIssue('', today, today)).toMatch(/đủ/)
    expect(reconcileRangeIssue('2026-11-06', '2026-11-05', today)).toMatch(/sau ngày kết thúc/)
    expect(reconcileRangeIssue('2026-11-01', '2026-11-06', today)).toMatch(/hôm qua/)
    expect(reconcileRangeIssue(today, today, today)).toMatch(/hôm qua/)
    expect(reconcileRangeIssue('2026-10-04', '2026-11-04', today)).toMatch(/31 ngày/)
  })
  it('cho phép tối đa 31 ngày, kết thúc hôm qua', () => {
    expect(reconcileRangeIssue('2026-10-05', '2026-11-04', today)).toBeNull()
    expect(reconcileRangeIssue('2026-11-04', '2026-11-04', today)).toBeNull()
  })
  it('previousDayIso qua đầu tháng / năm', () => {
    expect(previousDayIso('2026-11-01')).toBe('2026-10-31')
    expect(previousDayIso('2026-01-01')).toBe('2025-12-31')
  })
})

describe('reconcileRunSchema', () => {
  it('đọc chi tiết có 2 loại chỗ lệch (sales_daily và bảng sản phẩm)', () => {
    const run = reconcileRunSchema.parse({
      id: 'r1', startedAt: '2026-11-05T01:00:00Z', finishedAt: '2026-11-05T01:00:03Z', trigger: 'MANUAL',
      actorId: 'u1', fromDate: '2026-11-01', toDate: '2026-11-05', status: 'SUCCESS', mismatchCount: 2,
      errorMessage: null,
      mismatches: [
        { table: 'sales_daily', branchId: 'b1', date: '2026-11-02', channel: 'POS',
          stored: { orderCount: 3, revenue: '150000' }, expected: { orderCount: 4, revenue: '200000' } },
        { table: 'sales_product_daily', date: '2026-11-02', rowCount: 1, qtyBaseDiff: 10, revenueDiff: '50000', cogsAmountDiff: -2000 },
      ],
    })
    expect(run.mismatches?.map(isDailyMismatch)).toEqual([true, false])
    expect(run.mismatches?.[0]).toMatchObject({ stored: { revenue: 150000 }, expected: { revenue: 200000 } })
  })
  it('danh sách không có mismatches vẫn đọc được', () => {
    const run = reconcileRunSchema.parse({
      id: 'r2', startedAt: '2026-11-05T01:00:00Z', trigger: 'CRON', fromDate: '2026-11-04', toDate: '2026-11-04',
      status: 'RUNNING', mismatchCount: 0,
    })
    expect(run.mismatches).toBeUndefined()
  })
})
