import { describe, expect, it } from 'vitest'
import { receiptToLocalInput } from './goods-receipt-draft'

// Chạy dưới múi giờ America/New_York (project `tz`): kết quả vẫn phải theo giờ VN.
describe('receiptToLocalInput (tz)', () => {
  it('ISO có Z → giờ VN', () => {
    expect(receiptToLocalInput('2026-03-10T17:30:00.000Z')).toBe('2026-03-11T00:30')
  })
  it("phiếu cũ 'YYYY-MM-DD' → 00:00 giờ VN, không lệch ngày", () => {
    expect(receiptToLocalInput('2026-03-10')).toBe('2026-03-10T00:00')
  })
})
