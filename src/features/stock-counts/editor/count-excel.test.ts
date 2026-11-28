import { describe, expect, it } from 'vitest'
import type { StockRow } from '@/api/contract'
import { resolveCountRows } from './count-excel'

const stock = (lotId: string, qty: number): StockRow => ({
  branchId: 'b1', drugId: 'd1', drugCode: 'TH0001', drugName: 'Para', baseUnitName: 'Viên', qtyOnHand: qty,
  lot: { id: lotId, lotNumber: lotId.toUpperCase(), expDate: '2030-01-01' } as StockRow['lot'],
})

describe('resolveCountRows', () => {
  it('nhập được lô tồn 0 ở chi nhánh', () => {
    const { entries, errors } = resolveCountRows([{ rowNo: 2, code: 'TH0001', lot: '', counted: 7, reason: '' }], [], [stock('l1', 0)])
    expect(errors).toEqual([])
    expect(entries).toEqual([{ drugId: 'd1', lotId: 'l1', counted: 7, reason: '' }])
  })
  it('mã hàng chưa có lô nào → báo lỗi "chưa có lô"', () => {
    const { entries, errors } = resolveCountRows([{ rowNo: 2, code: 'TH9999', lot: '', counted: 1, reason: '' }], [], [stock('l1', 0)])
    expect(entries).toEqual([])
    expect(errors[0].message).toContain('chưa có lô nào')
  })
})
