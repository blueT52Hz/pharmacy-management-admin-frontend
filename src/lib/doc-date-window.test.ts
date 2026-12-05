import { describe, expect, it } from 'vitest'
import { docDateBounds, docDateIssue } from './doc-date-window'

const now = new Date('2026-11-20T02:30:00Z') // 20/11/2026 09:30 giờ VN

describe('docDateBounds / docDateIssue', () => {
  it('min = 00:00 của 7 ngày trước, max = bây giờ', () => {
    expect(docDateBounds(now)).toEqual({
      min: '2026-11-13T00:00',
      max: '2026-11-20T09:30',
    })
  })
  it('trong khoảng thì hợp lệ, kể cả đúng 00:00 ngày đầu', () => {
    expect(docDateIssue('2026-11-13T00:00', now)).toBeNull()
    expect(docDateIssue('2026-11-20T09:30', now)).toBeNull()
    expect(docDateIssue('', now)).toBeNull()
  })
  it('quá 7 ngày hoặc ở tương lai thì báo lỗi', () => {
    expect(docDateIssue('2026-11-12T23:59', now)).toMatch(
      /tối đa 7 ngày \(từ 13\/11\/2026\)/
    )
    expect(docDateIssue('2026-11-20T12:00', now)).toMatch(/tương lai/)
  })
})
