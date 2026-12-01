import { describe, expect, it } from 'vitest'
import type { StockRow } from '@/api/contract'
import { buildGroups, countAddedLotLines } from './stock-doc-lot-groups'

const lot = (drugId: string, id: string, qty: number, exp: string): StockRow => ({
  branchId: 'b1', drugId, drugCode: drugId, drugName: drugId, baseUnitName: 'Viên', qtyOnHand: qty,
  lot: { id, lotNumber: id, expDate: exp } as StockRow['lot'],
})
const rows = [lot('A', 'a1', 10, '2099-01-01'), lot('A', 'a2', 10, '2099-06-01'), lot('A', 'a3', 10, '2099-12-01'), lot('B', 'b1', 5, '2099-01-01')]
const RULES = { allowExpired: false }

describe('countAddedLotLines (đếm dòng lô sau khi rải FEFO)', () => {
  it('hàng mới: số lô mà SL rải tới', () => {
    expect(countAddedLotLines([], rows, RULES, { A: 5 })).toBe(1)
    expect(countAddedLotLines([], rows, RULES, { A: 15 })).toBe(2)
    expect(countAddedLotLines([], rows, RULES, { A: 25, B: 1 })).toBe(4)
  })
  it('hàng đã có trên phiếu: chỉ tính lô MỚI có SL (+1 vào lô đang có không thêm dòng)', () => {
    const groups = buildGroups({ drugIds: ['A'], savedLines: [], stockRows: rows, qty: { a1: '8' }, costs: {}, editable: true }, RULES)
    expect(countAddedLotLines(groups, rows, RULES, { A: 1 })).toBe(0) // a1: 8 → 9
    expect(countAddedLotLines(groups, rows, RULES, { A: 5 })).toBe(1) // 13 → a1 10 + a2 3
  })
  it('hàng không còn lô dùng được bị bỏ qua (editor từ chối)', () => {
    expect(countAddedLotLines([], rows, RULES, { Z: 5 })).toBe(0)
  })
})
