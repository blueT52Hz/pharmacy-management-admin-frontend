import { describe, expect, it } from 'vitest'
import { parseNonNegativeInt, parseOptionalMoney, readSheetByHeaders } from './doc-excel'

describe('parseNonNegativeInt', () => {
  it.each([
    [1.5, null], ['2.5', null], [7500.5, null], ['1.500', 1500], ['250.000', 250000], ['1,500', 1500], ['1.5.5', null],
    [-3, null], ['-3', null], ['abc', null], ['', null], [undefined, null], [0, 0], [12, 12], ['12', 12], [' 7 ', 7], ['1.50', null],
  ])('%s → %s', (v, out) => expect(parseNonNegativeInt(v)).toBe(out))
})

describe('parseOptionalMoney', () => {
  it.each([[undefined, undefined], ['', undefined], [null, undefined], [0, 0], [25000, 25000], ['250.000', 250000], [1.5, null], ['2.5', null], [-1, null], ['x', null]])(
    '%s → %s', (v, out) => expect(parseOptionalMoney(v)).toBe(out))
})

describe('readSheetByHeaders', () => {
  async function xlsxFile(rows: unknown[][]) {
    const XLSX = await import('xlsx')
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'S')
    return new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], 'a.xlsx')
  }
  it('số dòng là dòng THẬT trong Excel dù có dòng trống ở giữa', async () => {
    const rows = await readSheetByHeaders(await xlsxFile([['Mã hàng'], ['A'], [], ['B'], [], [], ['C']]), { 'mã hàng': 'code' }, ['code'], 'thiếu')
    expect(rows.map((r) => [r.rowNo, r.cells.code])).toEqual([[2, 'A'], [4, 'B'], [7, 'C']])
  })
})
