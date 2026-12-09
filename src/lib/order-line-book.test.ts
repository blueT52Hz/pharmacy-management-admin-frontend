import { describe, expect, it } from 'vitest'
import { lineBookLabel } from './order-line-book'

describe('lineBookLabel (chỉ đọc, đơn cũ)', () => {
  it('khác bảng của đơn → tên bảng', () => {
    expect(lineBookLabel({ priceBookName: 'A' }, { priceBookName: 'B' })).toBe('B')
    expect(lineBookLabel({}, { priceBookName: 'B' })).toBe('B')
  })
  it('trùng bảng của đơn → null', () => {
    expect(lineBookLabel({ priceBookName: 'A' }, { priceBookName: 'A' })).toBeNull()
  })
  it('đơn cũ có bảng đầu đơn, dòng không bảng → nhãn "Giá chung"', () => {
    expect(lineBookLabel({ priceBookName: 'A' }, { priceBookName: null })).toBe('Giá chung')
    expect(lineBookLabel({ priceBookName: 'A' }, {})).toBe('Giá chung')
  })
  it('đơn mới (không bảng) → không nhãn', () => {
    expect(lineBookLabel({ priceBookName: null }, { priceBookName: null })).toBeNull()
    expect(lineBookLabel({}, {})).toBeNull()
  })
})
