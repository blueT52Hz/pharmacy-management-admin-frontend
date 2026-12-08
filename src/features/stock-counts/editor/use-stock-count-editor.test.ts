import { describe, expect, it, vi } from 'vitest'
import { renderHook } from 'vitest-browser-react'
import type { StockRow } from '@/api/contract'

const rows: StockRow[] = []
vi.mock('@/api/hooks/use-doc-stock-rows', () => ({
  useDocStockRows: vi.fn(() => ({ data: rows, costs: {}, isLoading: false })),
}))

import { useDocStockRows } from '@/api/hooks/use-doc-stock-rows'
import { groupByDrug } from './count-editor-groups'
import { useStockCountEditor } from './use-stock-count-editor'

const stock = (drugId: string, lotId: string, qty: number): StockRow => ({
  branchId: 'b1', drugId, drugCode: drugId, drugName: drugId, baseUnitName: 'Viên', qtyOnHand: qty,
  lot: { id: lotId, lotNumber: lotId, expDate: '2030-01-01' } as StockRow['lot'],
})

describe('useStockCountEditor — lô tồn 0', () => {
  it('yêu cầu nguồn lô gồm cả tồn 0', async () => {
    await renderHook(() => useStockCountEditor(undefined, 'b1'))
    expect(vi.mocked(useDocStockRows)).toHaveBeenCalledWith(expect.objectContaining({ domain: 'stock-count', includeZero: true }))
  })

  it('thêm thuốc có lô tồn 0 + lô còn tồn: hiện cả hai, tồn sổ sách 0', async () => {
    rows.splice(0, rows.length, stock('a', 'l1', 4), stock('a', 'l2', 0), stock('z', 'l9', 0))
    const { result, act } = await renderHook(() => useStockCountEditor(undefined, 'b1'))
    let r: ReturnType<typeof result.current.addDrugs> | undefined
    await act(() => { r = result.current.addDrugs(['a']) })
    expect(r).toEqual({ added: 1, noStock: [] })
    expect(result.current.lines.map((l) => [l.lotId, l.systemQty])).toEqual([['l1', 4], ['l2', 0]])
  })

  it('nhập số thực tế cho lô tồn 0 → vào phiếu', async () => {
    rows.splice(0, rows.length, stock('z', 'l9', 0))
    const { result, act } = await renderHook(() => useStockCountEditor(undefined, 'b1'))
    await act(() => { result.current.addDrugs(['z']) })
    await act(() => { result.current.setLot('l9', { counted: '3' }) })
    expect(result.current.toCreateInput('b1').lines).toEqual([{ lotId: 'l9', countedQty: 3, reason: undefined }])
  })

  it('thuốc chưa từng có lô → noStock, không thêm', async () => {
    rows.splice(0, rows.length, stock('a', 'l1', 0))
    const { result, act } = await renderHook(() => useStockCountEditor(undefined, 'b1'))
    let r: ReturnType<typeof result.current.addDrugs> | undefined
    await act(() => { r = result.current.addDrugs(['nolot']) })
    expect(r).toEqual({ added: 0, noStock: ['nolot'] })
    expect(result.current.lines).toEqual([])
  })

  it('Enter chốt lô: trước là Chưa kiểm, sau chuyển Lệch', async () => {
    rows.splice(0, rows.length, stock('a', 'l1', 20))
    const { result, act } = await renderHook(() => useStockCountEditor(undefined, 'b1'))
    await act(() => { result.current.addDrugs(['a']) })
    await act(() => { result.current.setLot('l1', { counted: '2' }) })
    const before = groupByDrug(result.current.lines, result.current.draftOf, result.current.isConfirmed)
    expect(before[0].state).toBe('uncounted')

    await act(() => { result.current.confirmLot('l1') })
    const after = groupByDrug(result.current.lines, result.current.draftOf, result.current.isConfirmed)
    expect(after[0]).toMatchObject({ state: 'diff', counted: 2, diff: -18 })
  })

  it('thuốc nhiều lô: chốt một lô vẫn Chưa kiểm, chốt đủ lô mới chuyển', async () => {
    rows.splice(0, rows.length, stock('a', 'l1', 20), stock('a', 'l2', 5))
    const { result, act } = await renderHook(() => useStockCountEditor(undefined, 'b1'))
    await act(() => { result.current.addDrugs(['a']) })
    await act(() => { result.current.setLot('l1', { counted: '20' }) })
    await act(() => { result.current.confirmLot('l1') })
    const oneLot = groupByDrug(result.current.lines, result.current.draftOf, result.current.isConfirmed)
    expect(oneLot[0].state).toBe('uncounted')

    await act(() => { result.current.setLot('l2', { counted: '5' }) })
    await act(() => { result.current.confirmLot('l2') })
    const allLots = groupByDrug(result.current.lines, result.current.draftOf, result.current.isConfirmed)
    expect(allLots[0]).toMatchObject({ state: 'match', counted: 25 })
  })

  it('đã nhập đủ các lô rồi Enter một lô: chốt cả thuốc, không bắt Enter từng lô', async () => {
    rows.splice(0, rows.length, stock('a', 'l1', 20), stock('a', 'l2', 5))
    const { result, act } = await renderHook(() => useStockCountEditor(undefined, 'b1'))
    await act(() => { result.current.addDrugs(['a']) })
    await act(() => { result.current.setLot('l1', { counted: '20' }) })
    await act(() => { result.current.setLot('l2', { counted: '5' }) })
    await act(() => { result.current.confirmLot('l1') })
    const groups = groupByDrug(result.current.lines, result.current.draftOf, result.current.isConfirmed)
    expect(groups[0]).toMatchObject({ state: 'match', counted: 25 })
  })
})

describe('useStockCountEditor — applyImport giữ lý do', () => {
  it('ô Lý do trong file trống → giữ lý do đã gõ; có lý do → ghi đè', async () => {
    rows.splice(0, rows.length, stock('a', 'l1', 4), stock('b', 'l2', 4))
    const { result, act } = await renderHook(() => useStockCountEditor(undefined, 'b1'))
    await act(() => { result.current.addDrugs(['a', 'b']) })
    await act(() => { result.current.setLot('l1', { counted: '1', reason: 'Vỡ' }) })
    await act(() => { result.current.setLot('l2', { counted: '1', reason: 'Cũ' }) })
    await act(() => {
      result.current.applyImport([
        { drugId: 'a', lotId: 'l1', counted: 3, reason: '' },
        { drugId: 'b', lotId: 'l2', counted: 2, reason: 'Mới' },
      ])
    })
    expect(result.current.draftOf('l1')).toMatchObject({ counted: '3', reason: 'Vỡ' })
    expect(result.current.draftOf('l2')).toMatchObject({ counted: '2', reason: 'Mới' })
  })
})
