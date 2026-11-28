import { describe, expect, it } from 'vitest'
import { acceptIntText, formatAmount, parseAmount } from './int-input'

describe('acceptIntText', () => {
  it('accepts plain, grouped and empty text', () => {
    expect(acceptIntText('7', '1969500')).toBe('1969500')
    expect(acceptIntText('7', '1.969.500')).toBe('1969500')
    expect(acceptIntText('7', '')).toBe('')
  })
  it('rejects pasted decimals and a lone separator', () => {
    expect(acceptIntText('7', '12.5')).toBeNull()
    expect(acceptIntText('7', '1,5')).toBeNull()
    expect(acceptIntText('7', '1969500.50')).toBeNull()
    expect(acceptIntText('1.969', '1.969.')).toBeNull()
  })
  it('accepts selecting part of a formatted number and typing a digit', () => {
    // chọn "969" trong "1.969.500", gõ "1"
    expect(acceptIntText('1.969.500', '1.1.500')).toBe('11500')
    // thay 1 chữ số, xoá dấu chấm, xoá vùng chọn
    expect(acceptIntText('1.969.500', '1.969.700')).toBe('1969700')
    expect(acceptIntText('1.969.500', '1969.500')).toBe('1969500')
    expect(acceptIntText('1.969.500', '1.500')).toBe('1500')
  })
  it('helpers format and parse', () => {
    expect(parseAmount('1.200.000')).toBe(1_200_000)
    expect(parseAmount('')).toBeUndefined()
    expect(formatAmount(1234.6)).toBe('1.235')
  })
})
