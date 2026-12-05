import { describe, expect, it } from 'vitest'
import { shiftDate } from './end-of-day-calc'

// Chạy dưới America/New_York (project `tz`): cộng/trừ ngày phải theo lịch thuần.
describe('shiftDate dưới múi giờ máy khác VN', () => {
  it('cộng/trừ ngày qua ranh tháng, năm, năm nhuận', () => {
    expect(shiftDate('2026-03-01', -1)).toBe('2026-02-28')
    expect(shiftDate('2024-03-01', -1)).toBe('2024-02-29')
    expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftDate('2026-03-08', 1)).toBe('2026-03-09') // ngày chuyển DST ở New York
  })
})
