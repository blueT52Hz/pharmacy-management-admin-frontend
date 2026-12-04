// Chạy ở project vitest `tz` (trình duyệt đặt múi giờ America/New_York): mọi thứ vẫn phải ra giờ VN.
import { describe, expect, it } from 'vitest'
import { daysUntilExpiry } from './expiry'
import { docDateBounds, docDateIssue } from './doc-date-window'
import { datePresetRange } from './date-presets'
import { daysBetweenInclusive, lastDaysRange, toLocalDateKey } from './date-range'
import { formatDateTime, todayIso } from './format-display'
import { toLocalInput } from './local-datetime-input'
import {
  VN_TIME_ZONE, formatVnDate, formatVnDateTime, formatVnTime, isoToVnLocalInput, vnDateIso, vnDayEndIso, vnDayStartIso,
  vnLocalInputToIso, vnParts, vnTodayIso,
} from './vn-time'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { displayToLocal, localToDisplay } from '@/components/date-time-input'

describe('máy KHÔNG ở giờ VN', () => {
  it('múi giờ máy khác VN', () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).not.toBe(VN_TIME_ZONE)
    // Chốt: máy thật sự lệch (New York: -5/-4) → getHours theo máy ≠ giờ VN.
    expect(new Date('2026-12-03T17:30:00Z').getHours()).toBe(12)
  })

  it('vn-time', () => {
    expect(vnParts('2026-12-03T17:30:00Z')).toMatchObject({ day: 4, hour: 0, minute: 30 })
    expect(formatVnDateTime('2026-12-03T17:30:00Z')).toBe('04/12/2026 00:30')
    expect(formatVnDateTime('2026-12-03T16:59:59Z')).toBe('03/12/2026 23:59')
    expect(formatVnDate('2026-12-31T17:00:00Z')).toBe('01/01/2027')
    expect(formatVnDate('2026-12-03')).toBe('03/12/2026')
    expect(formatVnTime('2026-12-03T17:30:00Z')).toBe('00:30')
    expect(vnDateIso('2026-12-03T17:30:00Z')).toBe('2026-12-04')
    expect(vnTodayIso(new Date('2026-12-03T16:59:59Z'))).toBe('2026-12-03')
    expect(vnDayStartIso('2026-12-04')).toBe('2026-12-03T17:00:00.000Z')
    expect(vnDayEndIso('2026-12-04')).toBe('2026-12-04T16:59:59.999Z')
    expect(isoToVnLocalInput('2026-12-03T17:30:00Z')).toBe('2026-12-04T00:30')
    expect(vnLocalInputToIso('2026-12-04T00:30')).toBe('2026-12-03T17:30:00.000Z')
  })

  it('format-display / local-datetime-input / format-doc-date-time', () => {
    expect(formatDateTime('2026-12-03T17:30:00Z')).toBe('04/12/2026 00:30')
    expect(toLocalInput('2026-12-03T17:30:00Z')).toBe('2026-12-04T00:30')
    expect(formatDocDateTime('2026-12-03T17:30:00Z')).toBe('04/12/2026 00:30')
    expect(formatDocDateTime('2026-12-03')).toBe('03/12/2026 00:00')
    expect(todayIso()).toBe(vnTodayIso())
  })

  it('date-range / date-presets', () => {
    const now = new Date('2026-12-03T17:30:00Z') // máy NY: 03/12 12:30; VN: 04/12 00:30
    expect(toLocalDateKey(now)).toBe('2026-12-04')
    expect(lastDaysRange(7, now)).toEqual({ from: '2026-11-28', to: '2026-12-04' })
    expect(daysBetweenInclusive('2026-11-28', '2026-12-04')).toBe(7)
    expect(datePresetRange('today', now)).toEqual({ from: '2026-12-04', to: '2026-12-04' })
    expect(datePresetRange('yesterday', now)).toEqual({ from: '2026-12-03', to: '2026-12-03' })
    expect(datePresetRange('this-week', now)).toEqual({ from: '2026-11-30', to: '2026-12-06' })
    expect(datePresetRange('this-month', now)).toEqual({ from: '2026-12-01', to: '2026-12-31' })
    expect(datePresetRange('last-quarter', now)).toEqual({ from: '2026-07-01', to: '2026-09-30' })
  })

  it('expiry / doc-date-window', () => {
    const now = new Date('2026-12-03T17:30:00Z') // VN đã sang 04/12
    expect(daysUntilExpiry('2026-12-04', now)).toBe(0)
    expect(daysUntilExpiry('2026-12-10', now)).toBe(6)
    const b = docDateBounds(now)
    expect(b).toEqual({ min: '2026-11-27T00:00', max: '2026-12-04T00:30' })
    expect(docDateIssue('2026-12-04T00:30', now)).toBeNull()
    expect(docDateIssue('2026-12-04T01:30', now)).toMatch(/tương lai/)
    expect(docDateIssue('2026-11-26T23:59', now)).toMatch(/lùi/)
  })

  it('date-time-input (chuỗi thuần)', () => {
    expect(localToDisplay('2026-12-04T00:30')).toBe('04/12/2026 00:30')
    expect(displayToLocal('04/12/2026 00:30')).toBe('2026-12-04T00:30')
  })
})
