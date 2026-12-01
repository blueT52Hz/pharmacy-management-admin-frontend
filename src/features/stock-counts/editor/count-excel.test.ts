import { describe, expect, it } from 'vitest'
import type { StockRow } from '@/api/contract'
import { mapOf, resolved } from '@/test-utils/resolved-fixture'
import { readCountFile, resolveCountRows } from './count-excel'

const stock = (lotId: string, qty: number): StockRow => ({
  branchId: 'b1', drugId: 'id-TH0001', drugCode: 'TH0001', drugName: 'Para', baseUnitName: 'Viên', qtyOnHand: qty,
  lot: { id: lotId, lotNumber: lotId.toUpperCase(), expDate: '2030-01-01' } as StockRow['lot'],
})
const row = (code: string, extra = {}) => ({ rowNo: 2, code, lot: '', counted: 7, reason: '', ...extra })

describe('resolveCountRows — mã quá dài / số dòng nhận', () => {
  it('mã 51 ký tự → lỗi dòng, dòng khác vẫn nhận; imported = số dòng Excel nhận (trùng lô vẫn tính từng dòng)', () => {
    const long = 'X'.repeat(51)
    const m = mapOf(resolved('TH0001', 'found'))
    const { entries, errors, imported } = resolveCountRows(
      [row(long), row('TH0001', { rowNo: 3, counted: 1 }), row('TH0001', { rowNo: 4, counted: 5 })], [], [stock('l1', 1)], m)
    expect(errors).toHaveLength(1)
    expect(errors[0]).toMatchObject({ rowNo: 2, message: expect.stringContaining('Mã hàng quá dài') })
    expect(entries).toHaveLength(1)
    expect(imported).toBe(2)
  })
})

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
    expect(errors[0].message).toBe('Hàng có nhiều lô, cần ghi Số lô')
  })
  it('có Số lô → dòng đếm của đúng lô đó (không phân biệt hoa thường); lô không tồn tại → lỗi dòng', () => {
    const stocks = [stock('l1', 1), stock('l2', 1)]
    const m = mapOf(resolved('TH0001', 'found'))
    const { entries, errors } = resolveCountRows([row('TH0001', { lot: 'l2' }), row('TH0001', { rowNo: 3, lot: 'L9' })], [], stocks, m)
    expect(entries.map((e) => e.lotId)).toEqual(['l2'])
    expect(errors).toEqual([{ rowNo: 3, code: 'TH0001', message: 'Không có lô L9 của hàng này ở chi nhánh' }])
  })
  it('Số lô trống mà hàng chỉ có 1 lô → dùng lô đó', () => {
    const { entries } = resolveCountRows([row('TH0001')], [], [stock('l1', 1)], mapOf(resolved('TH0001', 'found')))
    expect(entries[0].lotId).toBe('l1')
  })
  it('lý do lệch: ghi vào dòng lô; trống KHÔNG lỗi (editor giữ "thiếu lý do"); > 500 ký tự → lỗi dòng', () => {
    const m = mapOf(resolved('TH0001', 'found'))
    const a = resolveCountRows([row('TH0001', { reason: 'Vỡ 2 viên' })], [], [stock('l1', 9)], m)
    expect(a.entries[0].reason).toBe('Vỡ 2 viên')
    const b = resolveCountRows([row('TH0001', { reason: '' })], [], [stock('l1', 9)], m)
    expect(b.errors).toEqual([])
    expect(b.entries[0].reason).toBe('')
    const c = resolveCountRows([row('TH0001', { reason: 'x'.repeat(501) })], [], [stock('l1', 9)], m)
    expect(c.entries).toEqual([])
    expect(c.errors[0].message).toBe('Lý do lệch quá dài (tối đa 500 ký tự)')
  })
})

describe('readCountFile (tên cột)', () => {
  it('nhận tên cột không dấu / hoa thường, thứ tự bất kỳ; file cũ chỉ Mã hàng + Thực tế vẫn đọc được', async () => {
    const XLSX = await import('xlsx')
    const file = (rows: unknown[][]) => {
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'KiemKho')
      return new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], 'k.xlsx')
    }
    const a = await readCountFile(file([['LY DO LECH', 'THUC TE', 'so lo', 'ma hang'], ['Vỡ', 5, 'L1', 'A']]))
    expect(a).toEqual([{ rowNo: 2, code: 'A', lot: 'L1', counted: 5, reason: 'Vỡ' }])
    const b = await readCountFile(file([['Mã hàng', 'Thực tế'], ['A', 5]]))
    expect(b).toEqual([{ rowNo: 2, code: 'A', lot: '', counted: 5, reason: '' }])
  })
})
