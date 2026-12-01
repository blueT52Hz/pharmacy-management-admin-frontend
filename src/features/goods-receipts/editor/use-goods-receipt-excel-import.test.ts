import { describe, expect, it, vi } from 'vitest'
import { renderHook } from 'vitest-browser-react'
import { mapOf, resolved } from '@/test-utils/resolved-fixture'

const drug = (id: string, trackLots: boolean) => ({
  id, code: id, name: id, baseUnitId: 'u1', trackLots, lastPurchaseCost: 1000,
  conversions: [{ unitId: 'u1', factor: 1 }, { unitId: 'u2', factor: 10 }],
})
vi.mock('@/api/hooks/use-drugs', () => ({ useDrugs: () => ({ data: { items: [drug('id-A', true), drug('id-N', false)] } }) }))
vi.mock('@/api/hooks/use-units', () => ({ useUnits: () => ({ data: [{ id: 'u1', name: 'Viên' }, { id: 'u2', name: 'Hộp' }] }) }))
vi.mock('@/api/hooks/use-purchase-expense-types', () => ({ usePurchaseExpenseTypes: () => ({ data: [] }) }))
vi.mock('@/api/hooks/use-store-settings', () => ({ useStoreSettings: () => ({ settings: { purchaseExpenseEnabled: false } }) }))

import { planReceiptImport, type ImportedRow } from './goods-receipt-excel'
import { applyReceiptGroups } from './use-goods-receipt-excel-import'
import { useGoodsReceiptEditor } from './use-goods-receipt-editor'

const row = (rowNo: number, code: string, o: Partial<ImportedRow> = {}): ImportedRow => ({
  rowNo, code, unit: '', lotNumber: 'L1', mfgDate: '2026-01-01', expDate: '2099-01-01', qty: 100, cost: null, discount: 0, note: '', ...o,
})
const MAP = mapOf(resolved('A', 'found', { id: 'id-A' }), resolved('N', 'found', { id: 'id-N' }))
const INCOMPLETE = 'id-A: có lô chưa đủ Số lô / Ngày SX / Hạn dùng'
const setup = () => renderHook(() => useGoodsReceiptEditor(undefined, 'b1', 'me'))

describe('editor.addLots', () => {
  it('hàng mới lên đầu với giá nhập cuối; hàng đã có: gộp lô (cùng ngày cộng SL, khác ngày → conflicts); hàng lạ → missing', async () => {
    const { result, act } = await setup()
    const lot = (n: string, qty: number, exp = '2099-01-01') => ({ lotNumber: n, mfgDate: '2026-01-01', expDate: exp, qty })
    let r: ReturnType<typeof result.current.addLots> | undefined
    await act(() => { r = result.current.addLots('id-A', [lot('L1', 5)], { unitCost: 7 }) })
    expect(r).toEqual({ status: 'ok', conflicts: [] })
    expect(result.current.items[0]).toMatchObject({ drugId: 'id-A', unitId: 'u1', unitCost: 7 })
    await act(() => { r = result.current.addLots('id-A', [lot('l1', 3), lot('L2', 2), lot('L1', 1, '2098-01-01')], { unitCost: 999 }) })
    expect(r).toEqual({ status: 'ok', conflicts: ['L1'] })
    expect(result.current.items).toHaveLength(1)
    expect(result.current.items[0].unitCost).toBe(7) // opts chỉ áp cho dòng mới
    expect(result.current.items[0].lots.map((l) => [l.lotNumber, l.qty])).toEqual([['L1', 8], ['L2', 2]])
    await act(() => { r = result.current.addLots('nope', [lot('X', 1)]) })
    expect(r).toEqual({ status: 'missing', conflicts: [] })
  })
})

describe('applyReceiptGroups', () => {
  it('P1: hàng đã đổi ĐVT sang Hộp, file ĐVT trống (= gốc) → báo lỗi, KHÔNG nối vào dòng Hộp', async () => {
    const { result, act } = await setup()
    await act(() => { result.current.addDrug('id-A', undefined, { unitId: 'u2' }) })
    const plan = planReceiptImport([row(2, 'A')], MAP, result.current.unitsOf)
    let out: ReturnType<typeof applyReceiptGroups> | undefined
    await act(() => { out = applyReceiptGroups(result.current, plan.groups, []) })
    expect(out!.imported).toBe(0)
    expect(out!.more.map((e) => e.rowNo)).toEqual([2])
    expect(result.current.items[0].lots).toEqual([])
  })
  it('P1: cùng ĐVT (file ghi Hộp, phiếu Hộp) → nối lô bình thường', async () => {
    const { result, act } = await setup()
    await act(() => { result.current.addDrug('id-A', undefined, { unitId: 'u2' }) })
    const plan = planReceiptImport([row(2, 'A', { unit: 'Hộp' })], MAP, result.current.unitsOf)
    let out: ReturnType<typeof applyReceiptGroups> | undefined
    await act(() => { out = applyReceiptGroups(result.current, plan.groups, []) })
    expect(out!.imported).toBe(1)
    expect(result.current.items[0].lots.map((l) => l.qty)).toEqual([100])
  })
  it('P1: nhánh hàng không theo lô cũng chặn khi ĐVT trống mà phiếu đang là Hộp', async () => {
    const { result, act } = await setup()
    await act(() => { result.current.addDrug('id-N', 1, { unitId: 'u2' }) })
    const plan = planReceiptImport([row(2, 'N')], MAP, result.current.unitsOf)
    let out: ReturnType<typeof applyReceiptGroups> | undefined
    await act(() => { out = applyReceiptGroups(result.current, plan.groups, []) })
    expect(out!.imported).toBe(0)
    expect(result.current.items[0].qty).toBe(1)
  })
  it('#6: lô gộp từ 2 dòng Excel mà lệch ngày với lô trên phiếu → trừ và báo đủ 2 dòng', async () => {
    const { result, act } = await setup()
    await act(() => { result.current.addLots('id-A', [{ lotNumber: 'L1', mfgDate: '2026-01-01', expDate: '2098-01-01', qty: 1 }]) })
    const plan = planReceiptImport([row(2, 'A', { qty: 4 }), row(3, 'A', { qty: 6 }), row(4, 'A', { lotNumber: 'L2' })], MAP, result.current.unitsOf)
    let out: ReturnType<typeof applyReceiptGroups> | undefined
    await act(() => { out = applyReceiptGroups(result.current, plan.groups, []) })
    expect(out!.more.map((e) => e.rowNo)).toEqual([2, 3])
    expect(out!.imported).toBe(1) // chỉ dòng 4 (L2)
  })
  it('thiếu số lô: vào phiếu là lô rỗng (giữ NSX/HSD/SL), nhiều dòng thiếu lô = nhiều lô riêng, có ghi chú nhẹ, Lưu/Hoàn thành bị chặn tới khi điền', async () => {
    const { result, act } = await setup()
    await act(() => { result.current.setHeader({ supplierId: 's1' }) })
    const plan = planReceiptImport([row(2, 'A'), row(3, 'A', { lotNumber: '', qty: 4 }), row(4, 'A', { lotNumber: '', qty: 6, expDate: '2098-01-01' })], MAP, result.current.unitsOf)
    expect(plan.errors).toEqual([])
    const notes: string[] = []
    let out: ReturnType<typeof applyReceiptGroups> | undefined
    await act(() => { out = applyReceiptGroups(result.current, plan.groups, notes) })
    expect(out!.imported).toBe(3)
    expect(out!.more).toEqual([])
    expect(notes).toEqual(['2 dòng chưa đủ Số lô / Ngày SX / Hạn dùng (2 thiếu Số lô) — hãy bổ sung trên phiếu trước khi Lưu/Hoàn thành'])
    expect(result.current.items[0].lots.map((l) => [l.lotNumber, l.qty, l.expDate])).toEqual([['L1', 100, '2099-01-01'], ['', 4, '2099-01-01'], ['', 6, '2098-01-01']])
    expect(result.current.saveIssue).toBe(INCOMPLETE)
    expect(result.current.completeIssue).toEqual({ message: INCOMPLETE, drugId: 'id-A' })
    // Điền số lô trên phiếu → hết chặn.
    await act(() => { result.current.setLots(result.current.items[0].key, result.current.items[0].lots.map((l, i) => ({ ...l, lotNumber: l.lotNumber || `X${i}` }))) })
    expect(result.current.saveIssue).toBeNull()
  })
  it('thiếu NSX / thiếu HSD / thiếu cả ba: vào phiếu, ghi chú đếm theo loại thiếu, chặn Lưu/Hoàn thành tới khi điền đủ từng trường', async () => {
    const { result, act } = await setup()
    await act(() => { result.current.setHeader({ supplierId: 's1' }) })
    const plan = planReceiptImport([
      row(2, 'A', { lotNumber: 'L1', mfgDate: '' }), row(3, 'A', { lotNumber: 'L2', expDate: '' }), row(4, 'A', { lotNumber: '', mfgDate: '', expDate: '' }),
    ], MAP, result.current.unitsOf)
    expect(plan.errors).toEqual([])
    const notes: string[] = []
    await act(() => { applyReceiptGroups(result.current, plan.groups, notes) })
    expect(notes).toEqual(['3 dòng chưa đủ Số lô / Ngày SX / Hạn dùng (1 thiếu Số lô, 2 thiếu Ngày SX, 2 thiếu Hạn dùng) — hãy bổ sung trên phiếu trước khi Lưu/Hoàn thành'])
    expect(result.current.saveIssue).toBe(INCOMPLETE)
    expect(result.current.completeIssue).toEqual({ message: INCOMPLETE, drugId: 'id-A' })
    const fill = async (f: (l: { lotNumber: string; mfgDate: string; expDate: string }, i: number) => object) =>
      act(() => { result.current.setLots(result.current.items[0].key, result.current.items[0].lots.map((l, i) => ({ ...l, ...f(l, i) }))) })
    await fill((l) => ({ mfgDate: l.mfgDate || '2026-01-01' })) // còn thiếu HSD (L2, dòng 3 cột) → vẫn chặn
    expect(result.current.saveIssue).toBe(INCOMPLETE)
    await fill((l) => ({ expDate: l.expDate || '2099-01-01' })) // còn thiếu số lô
    expect(result.current.saveIssue).toBe(INCOMPLETE)
    await fill((l, i) => ({ lotNumber: l.lotNumber || `X${i}` }))
    expect(result.current.saveIssue).toBeNull()
    expect(result.current.completeIssue).toBeNull()
  })
  it('gộp lô thiếu ngày với lô có ngày: cùng hàng + số lô → cộng SL, lấy ngày có giá trị; lô đã có trên phiếu thiếu ngày được bổ sung, không còn thiếu', async () => {
    const { result, act } = await setup()
    await act(() => { result.current.addLots('id-A', [{ lotNumber: 'L1', mfgDate: '', expDate: '', qty: 1 }]) })
    const plan = planReceiptImport([row(2, 'A', { lotNumber: 'L1', qty: 4 })], MAP, result.current.unitsOf)
    const notes: string[] = []
    let out: ReturnType<typeof applyReceiptGroups> | undefined
    await act(() => { out = applyReceiptGroups(result.current, plan.groups, notes) })
    expect(out!.more).toEqual([])
    expect(notes).toEqual([])
    expect(result.current.items[0].lots.map((l) => [l.lotNumber, l.qty, l.mfgDate, l.expDate])).toEqual([['L1', 5, '2026-01-01', '2099-01-01']])
  })
  it('thiếu số lô ở hàng không theo lô: không ghi chú, không chặn', async () => {
    const { result, act } = await setup()
    await act(() => { result.current.setHeader({ supplierId: 's1' }) })
    const plan = planReceiptImport([row(2, 'N', { lotNumber: '' })], MAP, result.current.unitsOf)
    const notes: string[] = []
    await act(() => { applyReceiptGroups(result.current, plan.groups, notes) })
    expect(result.current.saveIssue).toBeNull()
  })
  it('#5: hàng đã có trên phiếu, đơn giá file khác → ghi chú nhẹ, không đổi giá', async () => {
    const { result, act } = await setup()
    await act(() => { result.current.addLots('id-A', [{ lotNumber: 'L9', mfgDate: '2026-01-01', expDate: '2099-01-01', qty: 1 }], { unitCost: 500 }) })
    const plan = planReceiptImport([row(2, 'A', { cost: 800 })], MAP, result.current.unitsOf)
    const notes: string[] = []
    await act(() => { applyReceiptGroups(result.current, plan.groups, notes) })
    expect(notes).toEqual([expect.stringContaining('giữ đơn giá hiện tại')])
    expect(result.current.items[0].unitCost).toBe(500)
  })
})
