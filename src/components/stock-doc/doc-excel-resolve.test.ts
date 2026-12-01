import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mapOf, resolved } from '@/test-utils/resolved-fixture'

// Hàm thường (không vi.fn): spy của vitest gắn thêm handler vào promise bị từ chối và bị coi là lỗi chưa xử lý.
const calls: unknown[] = []
let impl: () => Promise<unknown> = async () => ({ items: [] })
vi.mock('@/api/hooks/use-branch-product-search', () => ({ resolveProductCodes: (p: unknown) => { calls.push(p); return impl() } }))

const { assertDocLineRoom, planQtyImport, rejectedToErrors, resolveFileCodes, statusErrorMessage, MAX_DOC_LINES, RESOLVE_API_ERROR } = await import('./doc-excel-resolve')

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

describe('planQtyImport (Xuất huỷ / Xuất dùng nội bộ)', () => {
  const map = mapOf(
    resolved('A', 'found'), resolved('B', 'found', { id: 'id-A', matchedBy: 'barcode', drugCode: 'A' }),
    resolved('C', 'out_of_stock'), resolved('D', 'not_in_branch'), resolved('E', 'not_found'), resolved('F', 'inactive')
  )
  it('gộp dòng trùng mã và mã + barcode cùng hàng; mỗi status lỗi một dòng', () => {
    const rows = [
      { rowNo: 2, code: 'A', qty: 3 }, { rowNo: 3, code: 'a', qty: 2 }, { rowNo: 4, code: 'B', qty: 5 },
      { rowNo: 5, code: 'C', qty: 1 }, { rowNo: 6, code: 'D', qty: 1 }, { rowNo: 7, code: 'E', qty: 1 }, { rowNo: 8, code: 'F', qty: 1 },
    ]
    const p = planQtyImport(rows, map, 'branch-in-stock')
    expect(p.totals).toEqual({ 'id-A': 10 })
    expect(p.errors.map((e) => [e.rowNo, e.message])).toEqual([
      [5, 'Hết tồn ở chi nhánh'], [6, 'Hàng chưa có trong kho chi nhánh'], [7, 'Không có mã hàng này'], [8, 'Hàng đã ngừng kinh doanh'],
    ])
    expect(p.notes).toEqual(['Dòng 4: barcode B khớp hàng A - Hàng A'])
  })
  it('editor từ chối hàng không có lô dùng được → lỗi dòng, không tính đã nhập', () => {
    const p = planQtyImport([{ rowNo: 2, code: 'A', qty: 1 }], map, 'branch-in-stock')
    const errors = [...p.errors]
    expect(rejectedToErrors(p.ok, ['id-A'], 'Hết tồn còn hạn ở chi nhánh', errors)).toBe(0)
    expect(errors).toEqual([{ rowNo: 2, code: 'A', message: 'Hết tồn còn hạn ở chi nhánh' }])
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
