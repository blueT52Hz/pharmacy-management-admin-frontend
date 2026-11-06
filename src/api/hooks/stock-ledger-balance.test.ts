import { describe, expect, it } from 'vitest'
import { withProductBalance } from './use-stock-batches'

describe('withProductBalance', () => {
  it('suy ngược tồn thuốc sau từ tồn hiện tại, dòng mới nhất trước', () => {
    // Dãy (mới → cũ): bán −10 từ L1, nhập +30 vào L2, nhập +60 vào L1 → hiện tại L1 = 50, L2 = 30, tổng 80.
    // "Tồn lô sau" (BE) lần lượt 50, 30, 60; "Tồn thuốc sau" phải là 80, 90, 60.
    const rows = [
      { id: 'c', qtyDelta: -10, balanceAfter: 50 },
      { id: 'b', qtyDelta: 30, balanceAfter: 30 },
      { id: 'a', qtyDelta: 60, balanceAfter: 60 },
    ]
    expect(withProductBalance(rows, 80).map((r) => r.productBalanceAfter)).toEqual([80, 90, 60])
  })

  it('không có dòng → mảng rỗng', () => {
    expect(withProductBalance([], 0)).toEqual([])
  })
})
