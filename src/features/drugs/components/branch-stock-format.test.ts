import { describe, expect, it } from 'vitest'
import { MAX_STOCK_DEFAULT, type BranchStock } from '@/api/contract'
import { formatStockoutDate, stockLimitsOf } from './branch-stock-format'

const stock = (over: Partial<BranchStock> = {}): BranchStock => ({
  sellable: 0, avgCost: null, lastPurchaseCost: null, soldLast30Days: 0, nearestExpiry: null,
  minStock: 200, maxStock: 5000, branches: null, ...over,
})

describe('stockLimitsOf', () => {
  it('dòng mock / Danh mục: ngưỡng chung của hàng', () => {
    expect(stockLimitsOf({ minStock: 10, maxStock: 99 })).toEqual({ min: 10, max: 99 })
  })

  it('dòng BE màn chi nhánh: định mức chi nhánh, không phải ngưỡng chung', () => {
    expect(stockLimitsOf({ minStock: 10, maxStock: 99, branchStock: stock() })).toEqual({ min: 200, max: 5000 })
    // Không có tối đa → không giới hạn.
    expect(stockLimitsOf({ minStock: 10, maxStock: 99, branchStock: stock({ maxStock: null }) }))
      .toEqual({ min: 200, max: MAX_STOCK_DEFAULT })
  })

  it('Toàn chuỗi (minStock null) → null', () => {
    expect(stockLimitsOf({ minStock: 10, maxStock: 99, branchStock: stock({ minStock: null, maxStock: null }) })).toBeNull()
  })
})

describe('formatStockoutDate', () => {
  it('ngày thuần BE đọc thẳng, không lệch múi giờ', () => {
    expect(formatStockoutDate('2027-01-05')).toBe('05/01/2027')
  })
})
