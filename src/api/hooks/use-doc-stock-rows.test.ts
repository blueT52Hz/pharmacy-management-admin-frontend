import { describe, expect, it } from 'vitest'
import type { StockBatchRow } from '@/api/contract'
import { toDocRows } from './use-doc-stock-rows'

const row = (id: string, drugId: string, qty: number, status: 'AVAILABLE' | 'QUARANTINE' = 'AVAILABLE'): StockBatchRow => ({
  branchId: 'b1', drugId, drugCode: drugId.toUpperCase(), drugName: drugId, baseUnitName: 'Viên', qtyOnHand: qty,
  lot: { id, lotNumber: id, expDate: '2030-01-01' } as StockBatchRow['lot'],
  be: { batchId: id, status, reservedQty: 0, availableQty: qty, isSellable: true, importPrice: 100, supplierName: null, blockedReason: null, blockedAt: null, blockedByName: null },
})
const ROWS = [row('l1', 'a', 5), row('l2', 'a', 0), row('l3', 'b', 0, 'QUARANTINE')]

describe('toDocRows', () => {
  it('mặc định bỏ lô tồn 0 (xuất huỷ/trả/chuyển giữ nguyên)', () => {
    const { data } = toDocRows(ROWS, { basis: 'onHand', includeBlocked: true })
    expect(data.map((r) => r.lot.id)).toEqual(['l1'])
  })
  it('includeZero giữ lô tồn 0, kể cả lô khoá khi includeBlocked', () => {
    const { data } = toDocRows(ROWS, { basis: 'onHand', includeBlocked: true, includeZero: true })
    expect(data.map((r) => [r.lot.id, r.qtyOnHand])).toEqual([['l1', 5], ['l2', 0], ['l3', 0]])
  })
  it('includeZero vẫn tôn trọng includeBlocked=false', () => {
    const { data } = toDocRows(ROWS, { basis: 'onHand', includeBlocked: false, includeZero: true })
    expect(data.map((r) => r.lot.id)).toEqual(['l1', 'l2'])
  })
  it('giá vốn không bị lô tồn 0 kéo lệch', () => {
    const { costs } = toDocRows(ROWS, { basis: 'onHand', includeBlocked: true, includeZero: true })
    expect(costs.a).toBe(100)
    expect(costs.b).toBe(0)
  })
})
