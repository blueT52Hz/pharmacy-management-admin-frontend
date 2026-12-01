import { describe, expect, it } from 'vitest'
import type { StockRow } from '@/api/contract'
import { mapOf, resolved } from '@/test-utils/resolved-fixture'
import { planPurchaseReturnImport, type PurchaseReturnRow } from './purchase-return-excel'

const lot = (drugCode: string, lotNumber: string, expDate: string, qty: number): StockRow => ({
  branchId: 'b1', drugId: `id-${drugCode}`, drugCode, drugName: drugCode, baseUnitName: 'Viên', qtyOnHand: qty,
  lot: { id: `${drugCode}-${lotNumber}`, lotNumber, expDate } as StockRow['lot'],
})
// A: lô L1 (HSD 2026-01, tồn 5), L2 (HSD 2027-01, tồn 10).
const STOCK = [lot('A', 'L2', '2027-01-01', 10), lot('A', 'L1', '2026-01-01', 5)]
const MAP = mapOf(resolved('A', 'found'), resolved('Z', 'out_of_stock'), resolved('Y', 'not_in_branch'), resolved('X', 'not_found'), resolved('W', 'inactive'))
const row = (rowNo: number, code: string, qty: number, lotNo = ''): PurchaseReturnRow => ({ rowNo, code, qty, lot: lotNo })
const run = (rows: PurchaseReturnRow[], current: Record<string, number> = {}) => planPurchaseReturnImport(rows, MAP, STOCK, current)

describe('planPurchaseReturnImport', () => {
  it('không có Số lô → rải HSD sớm nhất trước', () => {
    const p = run([row(2, 'A', 8)])
    expect(p.add).toEqual({ 'A-L1': 5, 'A-L2': 3 })
    expect(p.imported).toBe(1)
    expect(p.errors).toEqual([])
  })
  it('có Số lô → trừ đúng lô đó (không phân biệt hoa thường)', () => {
    expect(run([row(2, 'A', 4, 'l2')]).add).toEqual({ 'A-L2': 4 })
  })
  it('lô không tồn tại → lỗi; vượt tồn lô → lỗi kèm số còn', () => {
    const p = run([row(2, 'A', 1, 'L9'), row(3, 'A', 6, 'L1')])
    expect(p.add).toEqual({})
    expect(p.errors.map((e) => e.message)).toEqual(['Không có lô L9 của hàng này ở chi nhánh', 'Vượt tồn lô L1 (còn 5)'])
  })
  it('vượt tổng tồn khi không có Số lô → lỗi "Vượt tồn (còn N)"', () => {
    const p = run([row(2, 'A', 16)])
    expect(p.errors[0].message).toBe('Vượt tồn (còn 15)')
    expect(p.imported).toBe(0)
  })
  it('cùng hàng nhiều dòng: lô chỉ định trước, dòng tự rải sau, cộng dồn không vượt tồn', () => {
    const p = run([row(2, 'A', 10), row(3, 'A', 5, 'L1'), row(4, 'A', 3, 'L1')])
    // L1 còn 5: dòng 3 lấy hết, dòng 4 vượt (còn 0); dòng 2 tự rải 10 vào L2.
    expect(p.add).toEqual({ 'A-L1': 5, 'A-L2': 10 })
    expect(p.errors).toEqual([{ rowNo: 4, code: 'A', message: 'Vượt tồn lô L1 (còn 0)' }])
    expect(p.imported).toBe(2)
  })
  it('tính cả SL đã có trên phiếu (thêm bằng F3 trước)', () => {
    const p = run([row(2, 'A', 6)], { 'A-L1': 3 })
    expect(p.add).toEqual({ 'A-L1': 2, 'A-L2': 4 })
    expect(run([row(2, 'A', 14)], { 'A-L1': 3 }).errors[0].message).toBe('Vượt tồn (còn 12)')
  })
  it('status lỗi như Xuất huỷ', () => {
    const p = run([row(2, 'Z', 1), row(3, 'Y', 1), row(4, 'X', 1), row(5, 'W', 1)])
    expect(p.errors.map((e) => e.message)).toEqual([
      'Hết tồn ở chi nhánh', 'Hàng chưa có trong kho chi nhánh', 'Không có mã hàng này', 'Hàng đã ngừng kinh doanh',
    ])
    expect(p.drugIds).toEqual([])
  })
  it('hàng found nhưng màn chưa có lô tồn → lỗi dòng, không nuốt', () => {
    const p = planPurchaseReturnImport([row(2, 'A', 1)], MAP, [], {})
    expect(p.errors[0].message).toContain('Không còn lô tồn khả dụng')
  })
})
