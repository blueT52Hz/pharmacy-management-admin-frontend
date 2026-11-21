import { describe, expect, it } from 'vitest'
import { splitPreviewToLines } from './orders-be-api'

const lot = (id: string, quantity: number) => ({ batchId: id, batchNumber: id, expiryDate: '2027-12-26T00:00:00Z', quantity })
const row = (baseQuantity: number, allocations: ReturnType<typeof lot>[], shortfall = 0, availableQuantity = 100) => ({
  productUnitId: 'pu', productId: 'p', baseQuantity, allocations, availableQuantity, shortfall,
})

describe('splitPreviewToLines (dòng ＋ trùng đơn vị)', () => {
  it('mỗi dòng giỏ một preview, chia lô FEFO lần lượt theo thứ tự dòng', () => {
    const lines = [
      { drugId: 'd1', unitId: 'hop', qty: 1 },
      { drugId: 'd1', unitId: 'hop', qty: 2 },
    ]
    // 3 hộp × 10 = 30 đơn vị gốc; lô A còn 15, lô B 15.
    const out = splitPreviewToLines(lines, [0, 0], [row(30, [lot('A', 15), lot('B', 15)])])
    expect(out).toHaveLength(2)
    expect(out[0].qtyInBase).toBe(10)
    expect(out[0].allocations.map((a) => [a.lotNumber, a.qtyInBase])).toEqual([['A', 10]])
    expect(out[1].qtyInBase).toBe(20)
    expect(out[1].allocations.map((a) => [a.lotNumber, a.qtyInBase])).toEqual([['A', 5], ['B', 15]])
  })

  it('giữ đúng thứ tự khi xen kẽ thuốc khác; thiếu hàng báo theo nhóm', () => {
    const lines = [
      { drugId: 'd1', unitId: 'hop', qty: 1 },
      { drugId: 'd2', unitId: 'vi', qty: 1 },
      { drugId: 'd1', unitId: 'hop', qty: 1 },
    ]
    const out = splitPreviewToLines(lines, [0, 1, 0], [row(2, [], 1, 1), row(1, [lot('C', 1)])])
    expect(out.map((p) => p.drugId)).toEqual(['d1', 'd2', 'd1'])
    expect(out[0].shortfall).toBe(1)
    expect(out[2].shortfall).toBe(1)
    expect(out[1].allocations[0].lotNumber).toBe('C')
  })
})
