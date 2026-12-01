import { describe, expect, it } from 'vitest'
import { mapOf, resolved } from '@/test-utils/resolved-fixture'
import { planReceiptImport, type ImportedRow } from './goods-receipt-excel'

const row = (rowNo: number, code: string, qty: number, cost: number | null = null): ImportedRow => ({ rowNo, code, qty, cost, discount: 0 })

describe('planReceiptImport (scope chain)', () => {
  const map = mapOf(
    resolved('A', 'found'), resolved('B', 'found', { hasLot: false }), resolved('C', 'inactive'), resolved('D', 'not_found'),
    resolved('9300', 'found', { id: 'id-A', drugCode: 'A', matchedBy: 'barcode' })
  )
  it('gộp theo hàng, giữ giá dòng đầu; hàng chưa có lô ở chi nhánh vẫn thêm; not_found/inactive lỗi dòng', () => {
    const p = planReceiptImport([row(2, 'A', 3, 1000), row(3, 'B', 1), row(4, '9300', 2, 2000), row(5, 'C', 1), row(6, 'D', 1)], map)
    expect(p.groups).toEqual([
      { drugId: 'id-A', rowNo: 2, code: 'A', qty: 5, cost: 1000, discount: 0, rows: 2 },
      { drugId: 'id-B', rowNo: 3, code: 'B', qty: 1, cost: null, discount: 0, rows: 1 },
    ])
    expect(p.errors.map((e) => [e.rowNo, e.message])).toEqual([[5, 'Hàng đã ngừng kinh doanh'], [6, 'Không có mã hàng này']])
    expect(p.notes).toHaveLength(1)
  })
})
