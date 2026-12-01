import { describe, expect, it } from 'vitest'
import type { StockRow } from '@/api/contract'
import { mapOf, resolved } from '@/test-utils/resolved-fixture'
import { resolveCountRows } from './count-excel'

const stock = (lotId: string, qty: number): StockRow => ({
  branchId: 'b1', drugId: 'id-TH0001', drugCode: 'TH0001', drugName: 'Para', baseUnitName: 'Viên', qtyOnHand: qty,
  lot: { id: lotId, lotNumber: lotId.toUpperCase(), expDate: '2030-01-01' } as StockRow['lot'],
})
const row = (code: string, extra = {}) => ({ rowNo: 2, code, lot: '', counted: 7, reason: '', ...extra })

describe('resolveCountRows', () => {
  it('nhập được lô tồn 0 ở chi nhánh', () => {
    const { entries, errors } = resolveCountRows([row('TH0001')], [], [stock('l1', 0)], mapOf(resolved('TH0001', 'found')))
    expect(errors).toEqual([])
    expect(entries).toEqual([{ drugId: 'id-TH0001', lotId: 'l1', counted: 7, reason: '' }])
  })
  it('hàng chưa có lô ở chi nhánh (not_in_branch) → lỗi dòng, editor không hỗ trợ dòng chưa có lô', () => {
    const { entries, errors } = resolveCountRows([row('TH9999')], [], [stock('l1', 0)], mapOf(resolved('TH9999', 'not_in_branch')))
    expect(entries).toEqual([])
    expect(errors[0].message).toContain('chưa có lô ở chi nhánh')
  })
  it.each([['not_found', 'Không có mã hàng này'], ['inactive', 'Hàng đã ngừng kinh doanh']] as const)('%s → lỗi dòng', (status, msg) => {
    const { entries, errors } = resolveCountRows([row('X')], [], [], mapOf(resolved('X', status)))
    expect(entries).toEqual([])
    expect(errors[0].message).toBe(msg)
  })
  it('khớp barcode: nhập được và ghi chú mã hàng gốc', () => {
    const { entries, notes } = resolveCountRows([row('893001')], [], [stock('l1', 5)], mapOf(resolved('893001', 'found', { id: 'id-TH0001', drugCode: 'TH0001', matchedBy: 'barcode' })))
    expect(entries).toHaveLength(1)
    expect(notes[0]).toContain('TH0001')
  })
  it('hàng nhiều lô mà không ghi Số lô → lỗi', () => {
    const { errors } = resolveCountRows([row('TH0001')], [], [stock('l1', 1), stock('l2', 1)], mapOf(resolved('TH0001', 'found')))
    expect(errors[0].message).toContain('cần ghi rõ Số lô')
  })
})
