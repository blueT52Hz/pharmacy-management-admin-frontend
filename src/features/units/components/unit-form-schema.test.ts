import { describe, expect, it } from 'vitest'
import { suggestUnitCode } from './unit-form-schema'

describe('suggestUnitCode', () => {
  it('bỏ dấu, bỏ khoảng trắng, viết hoa', () => {
    expect(suggestUnitCode('Hộp 5 vỉ')).toBe('HOP5VI')
    expect(suggestUnitCode('Đơn vị Đặc biệt')).toBe('DONVIDACBIET')
  })
  it('rỗng → rỗng; quá 20 ký tự bị cắt', () => {
    expect(suggestUnitCode('')).toBe('')
    expect(suggestUnitCode('a'.repeat(30))).toHaveLength(20)
  })
})
