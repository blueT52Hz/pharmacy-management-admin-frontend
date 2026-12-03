import { describe, expect, it } from 'vitest'
import { changedFieldList, formatChangeValue } from './run-item-changes'

describe('formatChangeValue', () => {
  it('null/rỗng → (trống)', () => {
    expect(formatChangeValue('name', null)).toBe('(trống)')
    expect(formatChangeValue('name', '')).toBe('(trống)')
    expect(formatChangeValue('name', undefined)).toBe('(trống)')
  })
  it('boolean chỉ cho cột boolean', () => {
    expect(formatChangeValue('isPrescription', 'true')).toBe('Có')
    expect(formatChangeValue('isPrescription', 'false')).toBe('Không')
    expect(formatChangeValue('name', 'true')).toBe('true')
  })
  it('ngày chỉ cho cột ngày, giữ cả 2999-12-31', () => {
    expect(formatChangeValue('registeredAt', '2024-03-05')).toBe('05/03/2024')
    expect(formatChangeValue('registrationExpiresAt', '2999-12-31')).toBe(
      '31/12/2999'
    )
    expect(formatChangeValue('strength', '2024-03-05')).toBe('2024-03-05')
  })
})

describe('changedFieldList', () => {
  it('changes null → dùng changedFields (đợt cũ)', () => {
    const l = changedFieldList({
      changes: null,
      changedFields: ['name', 'zzz'],
    })
    expect(l).toEqual([
      { key: 'name', label: 'Tên thuốc' },
      { key: 'zzz', label: 'zzz' },
    ])
  })
  it('changes {} → rỗng', () => {
    expect(changedFieldList({ changes: {}, changedFields: ['name'] })).toEqual(
      []
    )
  })
  it('changes tập con → theo khóa changes', () => {
    const l = changedFieldList({
      changes: { strength: { from: 'a', to: 'b' } },
      changedFields: ['name', 'strength'],
    })
    expect(l.map((f) => f.key)).toEqual(['strength'])
  })
})
