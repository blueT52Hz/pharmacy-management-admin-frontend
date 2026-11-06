import { describe, expect, it } from 'vitest'
import { refundIssue } from './sales-orders-void-be-dialog'

describe('refundIssue (huỷ hoá đơn đã thu — lỗi bảo mật #1)', () => {
  it('đơn 0đ không cần khai tiền hoàn', () => {
    expect(refundIssue(undefined, 0)).toBeNull()
  })
  it('đơn > 0đ: số tiền hoàn phải > 0 và ≤ tổng đơn', () => {
    expect(refundIssue(undefined, 100_000)).toMatch(/lớn hơn 0/)
    expect(refundIssue(0, 100_000)).toMatch(/lớn hơn 0/)
    expect(refundIssue(100_001, 100_000)).toMatch(/vượt tổng đơn/)
    expect(refundIssue(100_000, 100_000)).toBeNull()
    expect(refundIssue(60_000, 100_000)).toBeNull()
  })
})
