import { describe, expect, it } from 'vitest'
import {
  VN_TIME_ZONE, addDaysIso, diffDaysIso, formatVnDate, formatVnDateTime, formatVnTime, isoToVnLocalInput,
  vnDateIso, vnDayEndIso, vnDayStartIso, vnLocalInputToIso, vnParts, vnPartsOrNull, vnTodayIso, weekdayOfIso, ymdFromParts,
} from './vn-time'

describe('vnParts', () => {
  it('17:30Z ngày 03/12 = 00:30 ngày 04/12 giờ VN', () => {
    expect(vnParts('2026-12-03T17:30:00Z')).toMatchObject({ year: 2026, month: 12, day: 4, hour: 0, minute: 30, second: 0 })
  })
  it('16:59:59Z vẫn là 03/12', () => {
    expect(vnParts('2026-12-03T16:59:59Z')).toMatchObject({ day: 3, hour: 23, minute: 59, second: 59 })
  })
  it('qua năm: 2026-12-31T17:00Z → 01/01/2027', () => {
    expect(vnParts('2026-12-31T17:00:00Z')).toMatchObject({ year: 2027, month: 1, day: 1, hour: 0 })
  })
  it('weekday: 04/12/2026 là thứ Sáu (5)', () => {
    expect(vnParts('2026-12-03T17:30:00Z').weekday).toBe(5)
  })
  it('nhận Date và number; không hợp lệ → null / ném lỗi', () => {
    const t = Date.parse('2026-06-15T05:00:00Z')
    expect(vnParts(t).hour).toBe(12)
    expect(vnParts(new Date(t)).hour).toBe(12)
    expect(vnPartsOrNull('rác')).toBeNull()
    expect(() => vnParts('rác')).toThrow()
  })
  it('múi giờ', () => expect(VN_TIME_ZONE).toBe('Asia/Ho_Chi_Minh'))
})

describe('format', () => {
  it('formatVnDateTime', () => {
    expect(formatVnDateTime('2026-12-03T17:30:00Z')).toBe('04/12/2026 00:30')
    expect(formatVnDateTime('2026-12-03T16:59:59Z')).toBe('03/12/2026 23:59')
    expect(formatVnDateTime('2026-12-03T16:59:59Z', { seconds: true })).toBe('03/12/2026 23:59:59')
    expect(formatVnDateTime('2026-12-31T17:00:00Z')).toBe('01/01/2027 00:00')
  })
  it('formatVnDateTime: rỗng/sai → —, chỉ-ngày = 00:00 VN', () => {
    expect(formatVnDateTime('')).toBe('—')
    expect(formatVnDateTime(undefined)).toBe('—')
    expect(formatVnDateTime(null)).toBe('—')
    expect(formatVnDateTime('abc')).toBe('—')
    expect(formatVnDateTime('2026-03-05')).toBe('05/03/2026 00:00')
  })
  it('formatVnDate: timestamp đổi theo giờ VN, chuỗi ngày thuần cắt chuỗi', () => {
    expect(formatVnDate('2026-12-03T17:30:00Z')).toBe('04/12/2026')
    expect(formatVnDate('2026-12-03T16:59:59Z')).toBe('03/12/2026')
    expect(formatVnDate('2026-12-03')).toBe('03/12/2026')
    expect(formatVnDate('')).toBe('—')
    expect(formatVnDate('x')).toBe('—')
  })
  it('formatVnTime', () => {
    expect(formatVnTime('2026-12-03T17:30:00Z')).toBe('00:30')
    expect(formatVnTime('2026-12-03T16:59:59Z')).toBe('23:59')
    expect(formatVnTime('')).toBe('—')
  })
})

describe('ngày VN', () => {
  it('vnDateIso / vnTodayIso', () => {
    expect(vnDateIso('2026-12-03T17:30:00Z')).toBe('2026-12-04')
    expect(vnDateIso('2026-12-03T16:59:59Z')).toBe('2026-12-03')
    expect(vnTodayIso(new Date('2026-12-31T17:00:00Z'))).toBe('2027-01-01')
    expect(vnTodayIso(Date.parse('2026-12-31T16:59:59Z'))).toBe('2026-12-31')
  })
  it('vnDayStartIso / vnDayEndIso', () => {
    expect(vnDayStartIso('2026-12-04')).toBe('2026-12-03T17:00:00.000Z')
    expect(vnDayEndIso('2026-12-04')).toBe('2026-12-04T16:59:59.999Z')
    expect(vnDayStartIso('2027-01-01')).toBe('2026-12-31T17:00:00.000Z')
    expect(() => vnDayStartIso('xx')).toThrow()
    expect(() => vnDayEndIso('xx')).toThrow()
  })
  it('cộng/trừ ngày, chuyển tháng/năm, năm nhuận', () => {
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDaysIso('2027-01-01', -1)).toBe('2026-12-31')
    expect(addDaysIso('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDaysIso('2026-03-01', -7)).toBe('2026-02-22')
    expect(() => addDaysIso('rác', 1)).toThrow()
  })
  it('ymdFromParts chuẩn hoá tràn', () => {
    expect(ymdFromParts(2026, 3, 0)).toBe('2026-02-28')
    expect(ymdFromParts(2026, 13, 1)).toBe('2027-01-01')
    expect(ymdFromParts(2026, 0, 31)).toBe('2025-12-31')
  })
  it('diffDaysIso / weekdayOfIso', () => {
    expect(diffDaysIso('2026-12-04', '2026-12-10')).toBe(6)
    expect(diffDaysIso('2026-12-04', '2026-12-01')).toBe(-3)
    expect(weekdayOfIso('2026-12-04')).toBe(5)
    expect(weekdayOfIso('2026-12-06')).toBe(0)
    expect(weekdayOfIso('1969-12-31')).toBe(3)
  })
})

describe('datetime-local', () => {
  it('isoToVnLocalInput', () => {
    expect(isoToVnLocalInput('2026-12-03T17:30:00Z')).toBe('2026-12-04T00:30')
    expect(isoToVnLocalInput('2026-12-31T17:00:00Z')).toBe('2027-01-01T00:00')
    expect(isoToVnLocalInput('')).toBe('')
    expect(isoToVnLocalInput('rác')).toBe('')
  })
  it('vnLocalInputToIso hiểu value là giờ VN', () => {
    expect(vnLocalInputToIso('2026-12-04T00:30')).toBe('2026-12-03T17:30:00.000Z')
    expect(vnLocalInputToIso('2027-01-01T00:00')).toBe('2026-12-31T17:00:00.000Z')
    expect(vnLocalInputToIso('2026-12-04T00:30:15')).toBe('2026-12-03T17:30:15.000Z')
  })
  it('vnLocalInputToIso: chỉ-ngày = 00:00 VN, có múi giữ nguyên, sai → ""', () => {
    expect(vnLocalInputToIso('2026-12-04')).toBe('2026-12-03T17:00:00.000Z')
    expect(vnLocalInputToIso('2026-12-03T17:30:00Z')).toBe('2026-12-03T17:30:00.000Z')
    expect(vnLocalInputToIso('2026-12-03T17:30:00+07:00')).toBe('2026-12-03T10:30:00.000Z')
    expect(vnLocalInputToIso('')).toBe('')
    expect(vnLocalInputToIso('rác')).toBe('')
  })
  it('khứ hồi', () => {
    expect(isoToVnLocalInput(vnLocalInputToIso('2026-07-09T23:45'))).toBe('2026-07-09T23:45')
  })
})
