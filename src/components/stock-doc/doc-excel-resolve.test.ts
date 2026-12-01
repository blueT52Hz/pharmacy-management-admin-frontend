import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { StockRow } from '@/api/contract'
import { mapOf, resolved } from '@/test-utils/resolved-fixture'
import type { LotQtyRow } from './doc-excel-resolve'

// Hàm thường (không vi.fn): spy của vitest gắn thêm handler vào promise bị từ chối và bị coi là lỗi chưa xử lý.
const calls: unknown[] = []
let impl: () => Promise<unknown> = async () => ({ items: [] })
vi.mock('@/api/hooks/use-branch-product-search', () => ({ resolveProductCodes: (p: unknown) => { calls.push(p); return impl() } }))

const { assertDocLineRoom, newLotLines, planLotImport, resolveFileCodes, statusErrorMessage, MAX_DOC_LINES, RESOLVE_API_ERROR } = await import('./doc-excel-resolve')

describe('statusErrorMessage', () => {
  it.each([
    ['found', 'branch-in-stock', null],
    ['not_found', 'branch-in-stock', 'Không có mã hàng này'],
    ['inactive', 'branch-in-stock', 'Hàng đã ngừng kinh doanh'],
    ['out_of_stock', 'branch-in-stock', 'Hết tồn ở chi nhánh'],
    ['not_in_branch', 'branch-in-stock', 'Hàng chưa có trong kho chi nhánh'],
    ['not_in_branch', 'branch-known', 'Hàng chưa có lô ở chi nhánh, hãy tạo phiếu Nhập hàng trước khi kiểm'],
    ['not_found', 'chain', 'Không có mã hàng này'],
    ['inactive', 'chain', 'Hàng đã ngừng kinh doanh'],
  ] as const)('%s / %s', (status, scope, msg) => {
    expect(statusErrorMessage(resolved('X', status), scope)).toBe(msg)
  })
})

describe('planLotImport (Xuất huỷ / Xuất dùng nội bộ)', () => {
  const lotRow = (id: string, lotNumber: string, expDate: string, qty: number): StockRow => ({
    branchId: 'b', drugId: id, drugCode: id, drugName: id, baseUnitName: 'Viên', qtyOnHand: qty,
    lot: { id: `${id}-${lotNumber}`, lotNumber, expDate } as StockRow['lot'],
  })
  // id-A: L1 (HSD 2020 - đã hết hạn, tồn 5), L2 (2098, tồn 10), L3 (2099, tồn 20), L0 (2099, tồn 0).
  const stock = [lotRow('id-A', 'L3', '2099-01-01', 20), lotRow('id-A', 'L1', '2020-01-01', 5), lotRow('id-A', 'L2', '2098-01-01', 10), lotRow('id-A', 'L0', '2099-01-01', 0)]
  const map = mapOf(
    resolved('A', 'found'), resolved('B', 'found', { id: 'id-A', matchedBy: 'barcode', drugCode: 'A' }),
    resolved('C', 'out_of_stock'), resolved('D', 'not_in_branch'), resolved('E', 'not_found'), resolved('F', 'inactive')
  )
  const r = (rowNo: number, code: string, qty: number, lot = '', extra: Partial<LotQtyRow> = {}): LotQtyRow => ({ rowNo, code, qty, lot, ...extra })
  const run = (rows: LotQtyRow[], rules = { allowExpired: true }, current: Record<string, number> = {}, overflow: 'error' | 'last-lot' = 'last-lot') =>
    planLotImport(rows, map, 'branch-in-stock', stock, rules, current, overflow)

  it('mỗi status lỗi một dòng; trùng mã và mã + barcode cùng hàng cộng dồn', () => {
    const p = run([r(2, 'A', 3), r(3, 'a', 2), r(4, 'B', 4), r(5, 'C', 1), r(6, 'D', 1), r(7, 'E', 1), r(8, 'F', 1)])
    expect(p.add).toEqual({ 'id-A-L1': 5, 'id-A-L2': 4 })
    expect(p.errors.map((e) => [e.rowNo, e.message])).toEqual([
      [5, 'Hết tồn ở chi nhánh'], [6, 'Hàng chưa có trong kho chi nhánh'], [7, 'Không có mã hàng này'], [8, 'Hàng đã ngừng kinh doanh'],
    ])
    expect(p.notes).toEqual(['Dòng 4: barcode B khớp hàng A - Hàng A'])
  })
  it('có Số lô → đúng lô đó (không phân biệt hoa thường); trống → rải HSD sớm nhất (lô hết hạn trước khi phiếu huỷ cho phép)', () => {
    expect(run([r(2, 'A', 4, 'l3')]).add).toEqual({ 'id-A-L3': 4 })
    expect(run([r(2, 'A', 8)]).add).toEqual({ 'id-A-L1': 5, 'id-A-L2': 3 })
  })
  it('lô sai → lỗi nêu rõ: không thuộc hàng / hết tồn / hết hạn (phiếu cấm) / vượt tồn lô', () => {
    const p = run([r(2, 'A', 1, 'L9'), r(3, 'A', 1, 'L0'), r(4, 'A', 1, 'L1'), r(5, 'A', 11, 'L2')], { allowExpired: false })
    expect(p.add).toEqual({})
    expect(p.errors.map((e) => e.message)).toEqual([
      'Không có lô L9 của hàng này ở chi nhánh', 'Lô L0 đã hết tồn', 'Lô L1 đã hết hạn, không dùng được', 'Vượt tồn lô L2 (còn 10)',
    ])
    expect(p.imported).toBe(0)
  })
  it('phiếu cấm lô hết hạn: dòng trống lô không rải vào lô hết hạn', () => {
    expect(run([r(2, 'A', 12)], { allowExpired: false }).add).toEqual({ 'id-A-L2': 10, 'id-A-L3': 2 })
  })
  it('dòng có lô xử lý trước: dòng trống lô không chiếm mất lô được chỉ định; cùng lô cộng SL', () => {
    const p = run([r(2, 'A', 14), r(3, 'A', 6, 'L2'), r(4, 'A', 5, 'L2'), r(5, 'A', 2, 'L2')], { allowExpired: false })
    // Dòng 3 lấy 6 của L2; dòng 4 (5) vượt phần còn 4; dòng 5 (2) cộng thêm vào L2; dòng 2 tự rải 14 vào phần còn lại (L2 còn 2, L3 12).
    expect(p.add).toEqual({ 'id-A-L2': 10, 'id-A-L3': 12 })
    expect(p.errors).toEqual([{ rowNo: 4, code: 'A', message: 'Vượt tồn lô L2 (còn 4)' }])
    expect(p.imported).toBe(3)
  })
  it('vượt tổng tồn khi trống lô: last-lot dồn phần dư vào lô cuối, error báo lỗi dòng', () => {
    expect(run([r(2, 'A', 40)], { allowExpired: false }).add).toEqual({ 'id-A-L2': 10, 'id-A-L3': 30 })
    const p = run([r(2, 'A', 40)], { allowExpired: false }, {}, 'error')
    expect(p.add).toEqual({})
    expect(p.errors[0].message).toBe('Vượt tồn (còn 30)')
  })
  it('tính SL đã có trên phiếu (thêm bằng F3 trước)', () => {
    expect(run([r(2, 'A', 5)], { allowExpired: false }, { 'id-A-L2': 8 }).add).toEqual({ 'id-A-L2': 2, 'id-A-L3': 3 })
  })
  it('hàng không còn lô dùng được → lỗi dòng, không nuốt', () => {
    const p = planLotImport([r(2, 'A', 1)], map, 'branch-in-stock', [], { allowExpired: true }, {}, 'last-lot')
    expect(p.errors[0].message).toBe('Không còn lô tồn khả dụng ở chi nhánh (lô bị khoá hoặc đang giữ chỗ)')
    const q = planLotImport([r(2, 'A', 1)], map, 'branch-in-stock', [], { allowExpired: false }, {}, 'error')
    expect(q.errors[0].message).toBe('Không còn lô tồn khả dụng (còn hạn) ở chi nhánh')
  })
  it('ghi chú theo hàng: dòng đầu thắng, chỉ lấy từ dòng được nhận; newLotLines đếm lô mới', () => {
    const p = run([r(2, 'A', 1, '', { note: 'a' }), r(3, 'A', 99, 'L9', { note: 'z' }), r(4, 'A', 1, 'L3', { note: 'b' })])
    expect(p.itemNotes).toEqual({ 'id-A': 'a' })
    expect(p.notes.some((n) => n.startsWith('Dòng 4'))).toBe(true)
    expect(newLotLines(p.add, { 'id-A-L1': 2 })).toBe(1)
  })
  it('lô trên editor kèm nhãn trạng thái ("L3 · Khoá") vẫn chọn được bằng số lô', () => {
    const blocked = [lotRow('id-A', 'L3 · Khoá', '2099-01-01', 20)]
    const p = planLotImport([r(2, 'A', 2, 'L3')], map, 'branch-in-stock', blocked, { allowExpired: true }, {}, 'last-lot')
    expect(p.add).toEqual({ 'id-A-L3 · Khoá': 2 })
  })
})

describe('resolveFileCodes', () => {
  beforeEach(() => { calls.length = 0 })
  it('lỗi API → "Không tra được mã hàng", không báo là không tìm thấy', async () => {
    impl = async () => { throw new Error('500') }
    const err = await resolveFileCodes(['A'], { branchId: 'b', scope: 'chain' }).catch((e: unknown) => e)
    expect((err as Error).message).toBe(RESOLVE_API_ERROR)
  })
  it('mã trùng không phân biệt hoa thường chỉ gửi một lần', async () => {
    impl = async () => ({ items: [resolved('A', 'found')] })
    const map = await resolveFileCodes(['A', ' a '], { branchId: 'b', scope: 'chain' })
    expect(calls).toEqual([{ branchId: 'b', scope: 'chain', codes: ['A'] }])
    expect(map.get('a')?.status).toBe('found')
  })
  it('mã > 50 ký tự không gửi BE (tránh 400 cả file); chỉ có mã dài → không gọi API', async () => {
    impl = async () => ({ items: [resolved('A', 'found')] })
    await resolveFileCodes(['A', 'X'.repeat(51)], { branchId: 'b', scope: 'chain' })
    expect(calls).toEqual([{ branchId: 'b', scope: 'chain', codes: ['A'] }])
    calls.length = 0
    expect((await resolveFileCodes(['X'.repeat(51)], { branchId: 'b', scope: 'chain' })).size).toBe(0)
    expect(calls).toEqual([])
  })
  it('mã có khoảng trắng thừa bên trong được gộp thành một dấu cách trước khi gửi (cùng quy ước BE)', async () => {
    impl = async () => ({ items: [resolved('SP 1', 'found')] })
    await resolveFileCodes(['SP   1', ' sp 1'], { branchId: 'b', scope: 'chain' })
    expect(calls).toEqual([{ branchId: 'b', scope: 'chain', codes: ['SP 1'] }])
  })
  it('400 của BE → hiện nguyên message BE thay vì câu chung', async () => {
    const { AxiosError } = await import('axios')
    impl = async () => { throw new AxiosError('x', '400', undefined, undefined, { status: 400, data: { code: 'VALIDATION_ERROR', message: 'Mỗi mã tối đa 50 ký tự' }, statusText: '', headers: {}, config: {} as never }) }
    await expect(resolveFileCodes(['A'], { branchId: 'b', scope: 'chain' })).rejects.toThrow('Mỗi mã tối đa 50 ký tự')
  })
  it('phạm vi theo chi nhánh mà chưa chọn chi nhánh → không gọi API, nhắc chọn chi nhánh', async () => {
    await expect(resolveFileCodes(['A'], { branchId: null, scope: 'branch-in-stock' })).rejects.toThrow('Chọn chi nhánh')
    expect(calls).toHaveLength(0)
  })
  it('BE thiếu mục → coi là lỗi tra', async () => {
    impl = async () => ({ items: [] })
    await expect(resolveFileCodes(['A'], { branchId: 'b', scope: 'chain' })).rejects.toThrow(RESOLVE_API_ERROR)
  })
})

describe('assertDocLineRoom (trần 200 dòng lô)', () => {
  it('đúng 200 dòng vẫn qua', () => {
    expect(() => assertDocLineRoom(150, 50)).not.toThrow()
    expect(() => assertDocLineRoom(0, MAX_DOC_LINES)).not.toThrow()
  })
  it('vượt 200 → báo rõ số dòng hiện có + file thêm, chặn cả lần import', () => {
    expect(() => assertDocLineRoom(150, 51)).toThrow('Phiếu tối đa 200 dòng (lô). Phiếu hiện có 150 dòng, file này thêm 51 dòng.')
    expect(() => assertDocLineRoom(200, 1)).toThrow('Phiếu hiện có 200 dòng, file này thêm 1 dòng.')
  })
})
