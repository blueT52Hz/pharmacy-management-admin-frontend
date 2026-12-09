import { describe, expect, it, vi } from 'vitest'

vi.mock('@tanstack/react-router', () => ({ getRouteApi: () => ({ useSearch: vi.fn(), useNavigate: vi.fn() }) }))

import { toPriceRowsQuery } from '@/api/hooks/use-price-books'
import { priceBookSearchSchema } from '../price-book-search'
import { activeFilterCount, priceRowsParams } from './use-price-book-search'

describe('priceRowsParams', () => {
  it('chỉ có codes, code, name, categoryIds (không còn branchId/bookIds/stock/priceOp/priceCompare/missingInBook)', () => {
    const p = priceRowsParams({ codes: ['A'], code: ' x ', name: '', categoryIds: ['c1'], page: 3, pageSize: 20 })
    expect(p).toEqual({ codes: ['A'], code: 'x', name: undefined, categoryIds: ['c1'] })
  })
  it('query gửi BE nối dấu phẩy và bỏ trường rỗng', () => {
    expect(toPriceRowsQuery({ codes: ['A', 'B'], categoryIds: [] })).toEqual({
      codes: 'A,B', code: undefined, name: undefined, categoryIds: undefined,
    })
  })
})

describe('priceBookSearchSchema', () => {
  it('URL cũ có khoá của bảng giá cũ thì bỏ qua, chỉ giữ khoá còn dùng', () => {
    const parsed = priceBookSearchSchema.parse({ bookIds: ['b1'], stock: 'in_stock', missing: true, code: 'A', page: 2, categoryIds: ['c'] })
    expect(Object.keys(parsed).sort()).toEqual(['categoryIds', 'code', 'page'])
  })
})

describe('activeFilterCount', () => {
  it('chỉ Nhóm hàng tính là bộ lọc', () => {
    expect(activeFilterCount({ categoryIds: ['c'], code: 'a' })).toBe(1)
    expect(activeFilterCount({ code: 'a' })).toBe(0)
  })
})
