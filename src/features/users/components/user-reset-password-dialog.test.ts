import { describe, expect, it } from 'vitest'
import { resetPasswordIssue } from './user-reset-password-dialog'

describe('resetPasswordIssue', () => {
  it('8–72 ký tự và phải khớp xác nhận', () => {
    expect(resetPasswordIssue('1234567', '1234567')).toMatch(/tối thiểu 8/)
    expect(resetPasswordIssue('x'.repeat(73), 'x'.repeat(73))).toMatch(
      /tối đa 72/
    )
    expect(resetPasswordIssue('12345678', '12345679')).toMatch(/không khớp/)
    expect(resetPasswordIssue('12345678', '12345678')).toBeNull()
  })
})
