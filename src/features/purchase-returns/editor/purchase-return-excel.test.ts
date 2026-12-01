import { describe, expect, it } from 'vitest'
import type { StockRow } from '@/api/contract'
import { mapOf, resolved } from '@/test-utils/resolved-fixture'
import type { LotQtyRow } from '@/components/stock-doc/doc-excel-resolve'
import { planPurchaseReturnImport, readPurchaseReturnFile } from './purchase-return-excel'

const lot = (drugCode: string, lotNumber: string, expDate: string, qty: number): StockRow => ({
  branchId: 'b1', drugId: `id-${drugCode}`, drugCode, drugName: drugCode, baseUnitName: 'Viên', qtyOnHand: qty,
  lot: { id: `${drugCode}-${lotNumber}`, lotNumber, expDate } as StockRow['lot'],
})
// A: lô L1 (HSD 2026-01, tồn 5), L2 (HSD 2027-01, tồn 10).
const STOCK = [lot('A', 'L2', '2027-01-01', 10), lot('A', 'L1', '2026-01-01', 5)]
const MAP = mapOf(resolved('A', 'found'), resolved('Z', 'out_of_stock'), resolved('Y', 'not_in_branch'), resolved('X', 'not_found'), resolved('W', 'inactive'))
const row = (rowNo: number, code: string, qty: number, lotNo = '', extra: Partial<LotQtyRow> = {}): LotQtyRow => ({ rowNo, code, qty, lot: lotNo, ...extra })
const run = (rows: LotQtyRow[], current: Record<string, number> = {}) => planPurchaseReturnImport(rows, MAP, STOCK, current)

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

async function xlsxFile(rows: unknown[][]) {
  const XLSX = await import('xlsx')
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'TraHang')
  return new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], 'tra.xlsx')
}

describe('readPurchaseReturnFile: Giá trả lại, Ghi chú', () => {
  it('đọc cột mới (tên không dấu / hoa thường); giá trống = không ghi giá', async () => {
    const { rows, errors } = await readPurchaseReturnFile(await xlsxFile([
      ['MA HANG', 'SO LUONG', 'so lo', 'Gia tra lai', 'ghi chu'],
      ['A', 3, 'L1', 12500, ' NCC nhận '],
      ['A', 2, '', '', ''],
      ['A', 1, '', 0, ''],
    ]))
    expect(errors).toEqual([])
    expect(rows).toEqual([
      { rowNo: 2, code: 'A', qty: 3, lot: 'L1', note: 'NCC nhận', price: 12500 },
      { rowNo: 3, code: 'A', qty: 2, lot: '', note: '' },
      { rowNo: 4, code: 'A', qty: 1, lot: '', note: '', price: 0 },
    ])
  })
  it('giá âm / thập phân / chữ, ghi chú > 200 ký tự → lỗi dòng; file cũ (chỉ Mã hàng + Số lượng) vẫn đọc được', async () => {
    const { rows, errors } = await readPurchaseReturnFile(await xlsxFile([
      ['Mã hàng', 'Số lượng', 'Giá trả lại', 'Ghi chú'],
      ['A', 1, -5, ''], ['A', 1, 10.5, ''], ['A', 1, 'abc', ''], ['A', 1, '', 'x'.repeat(201)], ['A', 1, '1.000', 'x'.repeat(200)],
    ]))
    expect(errors.map((e) => [e.rowNo, e.message])).toEqual([
      [2, 'Giá trả lại phải là số nguyên từ 0 trở lên'], [3, 'Giá trả lại phải là số nguyên từ 0 trở lên'],
      [4, 'Giá trả lại phải là số nguyên từ 0 trở lên'], [5, 'Ghi chú quá dài (tối đa 200 ký tự)'],
    ])
    expect(rows).toHaveLength(1)
    expect(rows[0].price).toBe(1000)
    const old = await readPurchaseReturnFile(await xlsxFile([['Mã hàng', 'Số lượng'], ['A', 2]]))
    expect(old.rows).toEqual([{ rowNo: 2, code: 'A', qty: 2, lot: '', note: '' }])
  })
})

describe('planPurchaseReturnImport: giá trả lại, ghi chú theo hàng', () => {
  it('giá/ghi chú dòng đầu thắng; dòng sau khác → ghi chú nhẹ; dòng lỗi không góp giá', () => {
    const p = run([row(2, 'A', 1, '', { price: 100, note: 'a' }), row(3, 'A', 1, '', { price: 200, note: 'b' }), row(4, 'A', 99, 'L1', { price: 300 })])
    expect(p.prices).toEqual({ 'id-A': 100 })
    expect(p.itemNotes).toEqual({ 'id-A': 'a' })
    expect(p.notes.filter((n) => n.startsWith('Dòng 3'))).toHaveLength(2)
    expect(p.errors.map((e) => e.rowNo)).toEqual([4])
  })
  it('không ghi giá → không có trong prices (dùng giá vốn lô)', () => {
    expect(run([row(2, 'A', 1)]).prices).toEqual({})
  })
})
