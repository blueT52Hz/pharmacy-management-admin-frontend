import { describe, expect, it } from 'vitest'
import { parseDateCell } from '@/components/stock-doc/doc-excel'
import { mapOf, resolved } from '@/test-utils/resolved-fixture'
import { mergeLots, receiptLineCount } from './goods-receipt-draft'
import { planReceiptImport, readReceiptFile, type ImportedRow } from './goods-receipt-excel'

// File cũ (chưa có cột ĐVT / Ghi chú) vẫn phải đọc được.
const HEADER = ['Mã hàng', 'Tên hàng', 'Số lô', 'Ngày sản xuất', 'Hạn dùng', 'Số lượng', 'Đơn giá', 'Giảm giá']
async function xlsxFile(rows: unknown[][]) {
  const XLSX = await import('xlsx')
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'NhapHang')
  return new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], 'nhap.xlsx')
}

describe('parseDateCell', () => {
  it.each([
    ['15/01/2026', '2026-01-15'], ['5/1/2026', '2026-01-05'], ['15-01-2026', '2026-01-15'], ['2026-01-15', '2026-01-15'],
    [46037, '2026-01-15'], // serial của ô ngày Excel
    ['', ''], [undefined, ''], ['   ', ''],
    ['31/02/2026', null], ['2026/01/15', null], ['abc', null], ['15/13/2026', null], [-5, null],
  ])('%s → %s', (v, out) => expect(parseDateCell(v)).toBe(out))
})

describe('readReceiptFile — đọc số cùng bộ đọc SL', () => {
  it("Đơn giá/Giảm giá: '250.000' = 250000; thập phân/âm/chữ → lỗi dòng; dòng lỗi giữ số dòng thật khi có dòng trống", async () => {
    const { ok, errors } = await readReceiptFile(await xlsxFile([
      HEADER,
      ['A', 'x', 'L1', '01/01/2020', '01/01/2099', 1, '250.000', '1.000'],
      [],
      ['A', 'x', 'L2', '01/01/2020', '01/01/2099', 1, '2.5', ''],
      ['A', 'x', 'L3', '01/01/2020', '01/01/2099', 1, 7500.5, ''],
      ['A', 'x', 'L4', '01/01/2020', '01/01/2099', 1, 100, 'abc'],
      ['A', 'x', 'L5', '01/01/2020', '01/01/2099', 1, -5, ''],
    ]))
    expect(ok.map((r) => [r.rowNo, r.cost, r.discount])).toEqual([[2, 250000, 1000]])
    expect(errors.map((e) => e.rowNo)).toEqual([4, 5, 6, 7])
  })
})

describe('readReceiptFile (cột, ngày, luật lô)', () => {
  it('đủ cột: parse lô + ngày dd/MM/yyyy, serial Excel, yyyy-MM-dd; giá trống = null', async () => {
    const { ok, errors } = await readReceiptFile(await xlsxFile([
      HEADER,
      ['A', 'x', 'LO1', '15/01/2020', '15/01/2099', 10, 25000, 0],
      ['A', 'x', 'LO2', 46037, 'ghi chú sai', 5, '', ''],
      ['B', 'x', 'LO3', '2020-01-01', 73416, 3, '', ''], // 73416 = 2101-01-01
    ]))
    expect(errors.map((e) => [e.rowNo, e.message])).toEqual([[3, 'Hạn dùng không hợp lệ (dd/MM/yyyy)']])
    expect(ok).toEqual([
      { rowNo: 2, code: 'A', lotNumber: 'LO1', mfgDate: '2020-01-15', expDate: '2099-01-15', qty: 10, cost: 25000, discount: 0, unit: '', note: '' },
      { rowNo: 4, code: 'B', lotNumber: 'LO3', mfgDate: '2020-01-01', expDate: '2101-01-01', qty: 3, cost: null, discount: 0, unit: '', note: '' },
    ])
  })

  it('nhận tên cột biến thể (lô, nsx, hsd, ...), thứ tự cột bất kỳ', async () => {
    const { ok, errors } = await readReceiptFile(await xlsxFile([
      ['SL', 'HSD', 'NSX', 'Lô', 'Mã hàng'],
      [2, '01/01/2099', '01/01/2020', 'L9', 'A'],
    ]))
    expect(errors).toEqual([])
    expect(ok[0]).toMatchObject({ code: 'A', lotNumber: 'L9', mfgDate: '2020-01-01', expDate: '2099-01-01', qty: 2 })
  })

  it.each([['Số lô'], ['Ngày sản xuất'], ['Hạn dùng']])('thiếu cột bắt buộc "%s" → ném lỗi chung của file', async (col) => {
    const idx = HEADER.indexOf(col)
    const rows = [HEADER, ['A', 'x', 'L1', '01/01/2020', '01/01/2099', 1, '', '']].map((r) => r.filter((_, i) => i !== idx))
    await expect(readReceiptFile(await xlsxFile(rows))).rejects.toThrow('File thiếu cột bắt buộc')
  })

  it('lỗi từng dòng rõ ràng, dòng tốt vẫn đọc được', async () => {
    const { ok, errors } = await readReceiptFile(await xlsxFile([
      HEADER,
      ['A', '', '', '01/01/2020', '01/01/2099', 1, '', ''], // thiếu lô: KHÔNG lỗi (điền trên phiếu)
      ['A', '', '', '', '', 1, '', ''], // thiếu cả lô + hai ngày: KHÔNG lỗi
      ['A', '', 'L1', '', '01/01/2099', 1, '', ''], // thiếu NSX: KHÔNG lỗi
      ['A', '', 'L2', '01/01/2020', '', 1, '', ''], // thiếu HSD: KHÔNG lỗi
      ['A', '', 'L2b', '', '01/01/2021', 1, '', ''], // chỉ có HSD đã qua → lỗi hết hạn
      ['A', '', 'L2c', '32/01/2020', '', 1, '', ''], // NSX sai dù HSD trống → lỗi định dạng
      ['A', '', 'L2d', '', '31/02/2099', 1, '', ''], // HSD không có thật → lỗi định dạng
      ['A', '', 'L3', '32/01/2020', '01/01/2099', 1, '', ''], // NSX sai
      ['A', '', 'L4', '01/01/2020', '01/01/2020', 1, '', ''], // HSD = NSX
      ['A', '', 'L5', '01/01/2020', '01/01/2021', 1, '', ''], // HSD < hôm nay
      ['A', '', 'L6', '01/01/2099', '01/01/2098', 1, '', ''], // HSD < NSX
      ['A', '', 'L7', '01/01/2020', '01/01/2099', 0, '', ''], // SL 0
      ['A', '', 'L'.repeat(51), '01/01/2020', '01/01/2099', 1, '', ''], // lô quá dài
      ['A'.repeat(51), '', 'L8', '01/01/2020', '01/01/2099', 1, '', ''], // mã quá dài
      ['A', '', 'L9', '01/01/2020', '01/01/2099', 1, 100, 200], // giảm > giá
      ['A', '', 'OK', '01/01/2020', '01/01/2099', 1, '', ''],
    ]))
    expect(errors.map((e) => [e.rowNo, e.message])).toEqual([
      [6, 'Lô đã hết hạn, không thể nhập kho'], [7, 'Ngày sản xuất không hợp lệ (dd/MM/yyyy)'], [8, 'Hạn dùng không hợp lệ (dd/MM/yyyy)'],
      [9, 'Ngày sản xuất không hợp lệ (dd/MM/yyyy)'], [10, 'Hạn sử dụng phải sau ngày sản xuất'],
      [11, 'Lô đã hết hạn, không thể nhập kho'], [12, 'Hạn sử dụng phải sau ngày sản xuất'],
      [13, 'Số lượng phải là số nguyên lớn hơn 0'], [14, 'Số lô quá dài (tối đa 50 ký tự)'],
      [15, 'Mã hàng quá dài (tối đa 50 ký tự)'], [16, 'Đơn giá / giảm giá không hợp lệ'],
    ])
    expect(ok.map((r) => [r.lotNumber, r.mfgDate, r.expDate])).toEqual([
      ['', '2020-01-01', '2099-01-01'], ['', '', ''], ['L1', '', '2099-01-01'], ['L2', '2020-01-01', ''], ['OK', '2020-01-01', '2099-01-01'],
    ])
  })
})

const row = (rowNo: number, code: string, lotNumber: string, qty: number, o: Partial<ImportedRow> = {}): ImportedRow => ({
  rowNo, code, unit: '', lotNumber, mfgDate: '2020-01-01', expDate: '2099-01-01', qty, cost: null, discount: 0, note: '', ...o,
})
// Hàng A có ĐVT gốc u1 (Viên) và u2 (Hộp); mọi hàng khác chỉ có đơn vị gốc.
const unitsOf = (drugId: string) => (drugId === 'id-A' ? [{ id: 'u1', name: 'Viên' }, { id: 'u2', name: 'Hộp' }] : [{ id: 'u1', name: 'Viên' }])

describe('planReceiptImport (scope chain)', () => {
  const map = mapOf(
    resolved('A', 'found'), resolved('B', 'found', { hasLot: false }), resolved('C', 'inactive'), resolved('D', 'not_found'),
    resolved('9300', 'found', { id: 'id-A', drugCode: 'A', matchedBy: 'barcode' })
  )
  it('cùng hàng nhiều lô → MỘT hàng nhiều lô (KHÔNG cộng SL khác lô); giá = dòng đầu; hàng chưa có lô ở chi nhánh vẫn thêm', () => {
    const p = planReceiptImport([row(2, 'A', 'L1', 3, { cost: 1000 }), row(3, 'B', 'L1', 1), row(4, '9300', 'L2', 2, { cost: 1000 })], map, unitsOf)
    expect(p.errors).toEqual([])
    expect(p.groups).toHaveLength(2)
    expect(p.groups[0]).toMatchObject({ drugId: 'id-A', cost: 1000, rows: 2 })
    expect(p.groups[0].lots.map((l) => [l.lotNumber, l.qty])).toEqual([['L1', 3], ['L2', 2]])
    expect(p.notes).toHaveLength(1) // barcode
  })
  it('trùng hàng + số lô + NSX + HSD → cộng SL; khác ngày → lỗi dòng (BE cấm trùng hàng + số lô)', () => {
    const p = planReceiptImport([row(2, 'A', 'L1', 3), row(3, 'A', 'l1', 4), row(4, 'A', 'L1', 5, { expDate: '2098-01-01' })], map, unitsOf)
    expect(p.groups[0].lots).toEqual([{ rowNo: 2, rowNos: [2, 3], lotNumber: 'L1', mfgDate: '2020-01-01', expDate: '2099-01-01', qty: 7 }])
    expect(p.groups[0].rows).toBe(2)
    expect(p.errors.map((e) => [e.rowNo, e.message])).toEqual([[4, 'Trùng số lô L1 với dòng 2 nhưng khác ngày sản xuất / hạn dùng']])
  })
  it('dòng thiếu số lô: mỗi dòng là một lô riêng (không cộng SL, không báo trùng), cùng tồn tại với lô có số', () => {
    const p = planReceiptImport([row(2, 'A', 'L1', 3), row(3, 'A', '', 4), row(4, 'A', '', 5), row(5, 'A', '  ', 6)], map, unitsOf)
    expect(p.errors).toEqual([])
    expect(p.groups[0].lots.map((l) => [l.lotNumber, l.qty])).toEqual([['L1', 3], ['', 4], ['', 5], ['', 6]])
    expect(p.groups[0].rows).toBe(4)
  })
  it('cùng số lô nhưng khác hàng là hai lô riêng', () => {
    const p = planReceiptImport([row(2, 'A', 'L1', 3), row(3, 'B', 'L1', 4)], map, unitsOf)
    expect(p.groups.map((g) => g.lots.length)).toEqual([1, 1])
  })
  it('not_found/inactive lỗi dòng; dòng khác vẫn vào; đơn giá khác dòng đầu có ghi chú', () => {
    const p = planReceiptImport([row(2, 'A', 'L1', 1, { cost: 1000 }), row(3, 'C', 'L1', 1), row(4, 'D', 'L1', 1), row(5, 'A', 'L2', 1, { cost: 2000 })], map, unitsOf)
    expect(p.errors.map((e) => [e.rowNo, e.message])).toEqual([[3, 'Hàng đã ngừng kinh doanh'], [4, 'Không có mã hàng này']])
    expect(p.groups[0].lots).toHaveLength(2)
    expect(p.notes[0]).toContain('Dòng 5')
  })
})

describe('mergeLots — lô chưa có số lô', () => {
  it('luôn là lô riêng, không gộp với nhau hay với lô có số', () => {
    const add = (qty: number) => ({ lotNumber: '', mfgDate: '2026-01-01', expDate: '2099-01-01', qty })
    const r = mergeLots([], [add(1), add(2), { ...add(3), lotNumber: 'L1' }])
    expect(r.conflicts).toEqual([])
    expect(r.lots.map((l) => [l.lotNumber, l.qty])).toEqual([['', 1], ['', 2], ['L1', 3]])
    expect(mergeLots(r.lots, [add(4)]).lots).toHaveLength(4)
  })
})

describe('lô thiếu ngày: gộp theo (hàng, số lô)', () => {
  const map = mapOf(resolved('A', 'found'))
  const none = { mfgDate: '', expDate: '' }
  it('một dòng thiếu ngày + một dòng có ngày (cùng số lô) → gộp, cộng SL, lấy ngày có giá trị, không lỗi', () => {
    const p = planReceiptImport([row(2, 'A', 'L1', 3, none), row(3, 'A', 'l1', 4), row(4, 'A', 'L1', 5, { mfgDate: '', expDate: '2099-01-01' })], map, unitsOf)
    expect(p.errors).toEqual([])
    expect(p.groups[0].lots).toEqual([{ rowNo: 2, rowNos: [2, 3, 4], lotNumber: 'L1', mfgDate: '2020-01-01', expDate: '2099-01-01', qty: 12 }])
    expect(p.groups[0].rows).toBe(3)
  })
  it('hai dòng cùng số lô có ngày khác nhau (cả hai đều có) → lỗi trùng lô; ghép mfg + exp từ hai dòng mà HSD<=NSX → lỗi', () => {
    const a = planReceiptImport([row(2, 'A', 'L1', 3), row(3, 'A', 'L1', 4, { mfgDate: '2021-01-01', expDate: '' })], map, unitsOf)
    expect(a.errors.map((e) => e.rowNo)).toEqual([3])
    const b = planReceiptImport([row(2, 'A', 'L1', 3, { mfgDate: '', expDate: '2025-01-01' }), row(3, 'A', 'L1', 4, { mfgDate: '2030-01-01', expDate: '' })], map, unitsOf)
    expect(b.errors.map((e) => e.rowNo)).toEqual([3])
    expect(b.groups[0].lots).toHaveLength(1)
  })
  it('dòng thiếu số lô vẫn là lô riêng dù cùng ngày', () => {
    const p = planReceiptImport([row(2, 'A', '', 1, none), row(3, 'A', '', 2, none)], map, unitsOf)
    expect(p.groups[0].lots).toHaveLength(2)
  })
})

describe('mergeLots — lô thiếu ngày', () => {
  it('gộp bổ sung ngày vào lô cũ; xung đột khi cả hai có ngày khác', () => {
    const cur = [{ key: 'k', lotNumber: 'L1', mfgDate: '', expDate: '2099-01-01', qty: 2 }]
    const m = mergeLots(cur, [
      { lotNumber: 'L1', mfgDate: '2020-01-01', expDate: '', qty: 3 },
      { lotNumber: 'L1', mfgDate: '2021-01-01', expDate: '', qty: 9 },
    ])
    expect(m.lots).toEqual([{ key: 'k', lotNumber: 'L1', mfgDate: '2020-01-01', expDate: '2099-01-01', qty: 5 }])
    expect(m.conflicts).toEqual(['L1'])
  })
})

describe('cột ĐVT, Ghi chú (đọc file)', () => {
  const H2 = ['Mã hàng', 'ĐVT', 'Số lô', 'Ngày sản xuất', 'Hạn dùng', 'Số lượng', 'Ghi chú']
  it('nhận cột ĐVT + Ghi chú, tên cột không dấu / viết hoa', async () => {
    const { ok, errors } = await readReceiptFile(await xlsxFile([
      ['MA HANG', 'dvt', 'SO LO', 'NGAY SAN XUAT', 'HAN DUNG', 'SO LUONG', 'GHI CHU'],
      ['A', 'Hộp', 'L1', '01/01/2020', '01/01/2099', 2, ' Hàng mới '],
    ]))
    expect(errors).toEqual([])
    expect(ok[0]).toMatchObject({ code: 'A', unit: 'Hộp', lotNumber: 'L1', qty: 2, note: 'Hàng mới' })
  })
  it('ghi chú đúng 200 ký tự được, 201 ký tự → lỗi dòng', async () => {
    const { ok, errors } = await readReceiptFile(await xlsxFile([
      H2,
      ['A', '', 'L1', '01/01/2020', '01/01/2099', 1, 'x'.repeat(200)],
      ['A', '', 'L2', '01/01/2020', '01/01/2099', 1, 'x'.repeat(201)],
    ]))
    expect(ok.map((r) => r.lotNumber)).toEqual(['L1'])
    expect(errors.map((e) => [e.rowNo, e.message])).toEqual([[3, 'Ghi chú quá dài (tối đa 200 ký tự)']])
  })
})

describe('planReceiptImport: ĐVT và ghi chú', () => {
  const map = mapOf(resolved('A', 'found'), resolved('B', 'found'))
  it('ĐVT theo tên (không phân biệt dấu/hoa thường) → unitId; trống → đơn vị gốc (undefined)', () => {
    const p = planReceiptImport([row(2, 'A', 'L1', 1, { unit: 'hop' }), row(3, 'B', 'L1', 1)], map, unitsOf)
    expect(p.errors).toEqual([])
    expect(p.groups.map((g) => g.unitId)).toEqual(['u2', undefined])
  })
  it('ĐVT lạ → lỗi dòng nêu tên đơn vị', () => {
    const p = planReceiptImport([row(2, 'B', 'L1', 1, { unit: 'Hộp' })], map, unitsOf)
    expect(p.groups).toEqual([])
    expect(p.errors).toEqual([{ rowNo: 2, code: 'B', message: 'Hàng này không có ĐVT "Hộp"' }])
  })
  it('cùng hàng ghi hai ĐVT khác nhau → dòng sau lỗi; ghi tên đơn vị gốc cũng khớp dòng để trống', () => {
    const p = planReceiptImport([row(2, 'A', 'L1', 1, { unit: 'Hộp' }), row(3, 'A', 'L2', 1, { unit: 'Viên' }), row(4, 'A', 'L3', 1, { unit: 'Hộp' })], map, unitsOf)
    expect(p.errors.map((e) => [e.rowNo, e.message])).toEqual([[3, 'ĐVT khác với dòng 2: mỗi hàng chỉ một ĐVT trên phiếu']])
    expect(p.groups[0].lots.map((l) => l.lotNumber)).toEqual(['L1', 'L3'])
    const q = planReceiptImport([row(2, 'A', 'L1', 1), row(3, 'A', 'L2', 1, { unit: 'Viên' })], map, unitsOf)
    expect(q.errors).toEqual([])
  })
  it('ghi chú: dòng đầu có ghi chú thắng, dòng sau khác → ghi chú nhẹ', () => {
    const p = planReceiptImport([row(2, 'A', 'L1', 1), row(3, 'A', 'L2', 1, { note: 'Một' }), row(4, 'A', 'L3', 1, { note: 'Hai' })], map, unitsOf)
    expect(p.groups[0].note).toBe('Một')
    expect(p.notes.some((n) => n.startsWith('Dòng 4') && n.includes('ghi chú'))).toBe(true)
  })
})

describe('mergeLots / receiptLineCount', () => {
  it('lô trùng cùng ngày cộng SL, khác ngày vào conflicts, lô mới nối thêm', () => {
    const cur = [{ key: 'k', lotNumber: 'L1', mfgDate: '2020-01-01', expDate: '2099-01-01', qty: 2 }]
    const m = mergeLots(cur, [
      { lotNumber: 'l1', mfgDate: '2020-01-01', expDate: '2099-01-01', qty: 3 },
      { lotNumber: 'L1', mfgDate: '2020-01-01', expDate: '2098-01-01', qty: 9 },
      { lotNumber: 'L2', mfgDate: '2020-01-01', expDate: '2099-01-01', qty: 1 },
    ])
    expect(m.lots.map((l) => [l.lotNumber, l.qty])).toEqual([['L1', 5], ['L2', 1]])
    expect(m.conflicts).toEqual(['L1'])
    expect(cur[0].qty).toBe(2) // không đổi bản gốc
  })
  it('đếm dòng gửi BE: mỗi lô 1 dòng, hàng chưa có lô 1 dòng', () => {
    const lot = (n: string) => ({ key: n, lotNumber: n, mfgDate: '', expDate: '', qty: 1 })
    const it = (lots: ReturnType<typeof lot>[]) => ({ key: 'x', drugId: 'd', unitId: 'u', qty: 0, unitCost: 0, discount: 0, lots })
    expect(receiptLineCount([it([lot('a'), lot('b'), lot('c')]), it([]), it([lot('z')])])).toBe(5)
  })
})
