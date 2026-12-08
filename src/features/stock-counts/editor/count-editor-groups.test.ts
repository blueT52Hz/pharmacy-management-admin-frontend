import { describe, expect, it } from 'vitest'
import { completionBlockers, groupByDrug, isLotPendingCount, tabCounts, type EditorLine, type LotDraft } from './count-editor-groups'

const line = (lotId: string, systemQty: number, drugId = 'd1'): EditorLine => ({
  lotId, drugId, drugCode: drugId, drugName: drugId, unitName: 'Viên', lotNumber: lotId, expDate: '2030-01-01', systemQty, unitCost: 10,
})
const d = (counted: string, reason = ''): LotDraft => ({ counted, reason })

describe('isLotPendingCount', () => {
  it('tồn > 0 để trống → chưa đếm', () => expect(isLotPendingCount(line('a', 3), d(''))).toBe(true))
  it('tồn 0 để trống → không chưa đếm', () => expect(isLotPendingCount(line('a', 0), d('  '))).toBe(false))
  it('đã nhập số (kể cả 0) → không chưa đếm', () => {
    expect(isLotPendingCount(line('a', 3), d('0'))).toBe(false)
    expect(isLotPendingCount(line('a', 0), d('5'))).toBe(false)
  })
})

describe('Hoàn thành / tab với lô tồn 0', () => {
  const run = (drafts: Record<string, LotDraft>, lines: EditorLine[]) => {
    const groups = groupByDrug(lines, (id) => drafts[id] ?? d(''))
    return { groups, blockers: completionBlockers(groups), tabs: tabCounts(groups) }
  }
  it('lô tồn 0 trống không chặn, thuốc vào Khớp', () => {
    const r = run({ l1: d('4') }, [line('l1', 4), line('l2', 0)])
    expect(r.blockers).toEqual({ uncounted: 0, missingReason: 0 })
    expect(r.tabs).toMatchObject({ match: 1, uncounted: 0, diff: 0 })
  })
  it('lô tồn > 0 trống vẫn chặn', () => {
    const r = run({}, [line('l1', 4), line('l2', 0)])
    expect(r.blockers.uncounted).toBe(1)
    expect(r.tabs.uncounted).toBe(1)
  })
  it('nhập 5 cho lô tồn 0 → chênh +5, cần lý do', () => {
    const r = run({ l1: d('4'), l2: d('5') }, [line('l1', 4), line('l2', 0)])
    expect(r.blockers).toEqual({ uncounted: 0, missingReason: 1 })
    expect(r.tabs.diff).toBe(1)
  })
})

describe('Lô gõ số nhưng chưa chốt (chưa Enter)', () => {
  it('vẫn ở Chưa kiểm, chưa cộng vào tổng/lệch', () => {
    const [g] = groupByDrug([line('l1', 20)], () => d('2'), () => false)
    expect(g).toMatchObject({ state: 'uncounted', counted: null, diff: null, diffValue: null })
    expect(g.lots[0]).toMatchObject({ counted: null, diff: null, pending: true })
    expect(completionBlockers([g]).uncounted).toBe(1)
  })

  it('chốt rồi mới phân loại theo số đã gõ', () => {
    const [g] = groupByDrug([line('l1', 20)], () => d('2'), () => true)
    expect(g).toMatchObject({ state: 'diff', counted: 2, diff: -18 })
  })

  it('lô chưa nhập gì vẫn Chưa kiểm dù đã chốt', () => {
    const [g] = groupByDrug([line('l1', 20)], () => d(''), () => true)
    expect(g).toMatchObject({ state: 'uncounted', counted: null })
  })

  it('lô tồn 0 để trống, chưa chốt vẫn mặc định 0 = Khớp', () => {
    const [g] = groupByDrug([line('l1', 0)], () => d(''), () => false)
    expect(g).toMatchObject({ state: 'match', counted: 0, diff: 0 })
  })
})

describe('Hiển thị số liệu khi lô tồn 0 để trống', () => {
  it('thuốc chỉ có lô tồn 0 trống → thực tế 0, chênh 0, Khớp', () => {
    const [g] = groupByDrug([line('l1', 0), line('l2', 0)], () => d(''))
    expect(g).toMatchObject({ state: 'match', counted: 0, diff: 0, diffValue: 0 })
    expect(g.lots.map((l) => [l.counted, l.diff])).toEqual([[0, 0], [0, 0]])
  })
  it('lô tồn > 0 trống: lô vẫn null (chưa kiểm), dòng thuốc chưa có số → "—"', () => {
    const [g] = groupByDrug([line('l1', 4), line('l2', 0)], () => d(''))
    expect(g).toMatchObject({ state: 'uncounted', counted: null, diff: null, diffValue: null })
    expect(g.lots.find((l) => l.line.lotId === 'l1')).toMatchObject({ counted: null, diff: null })
  })
  it('tổng dòng thuốc chỉ cộng lô đã gõ', () => {
    const [g] = groupByDrug([line('l1', 4), line('l2', 0)], (id) => (id === 'l1' ? d('3', 'vỡ') : d('')))
    expect(g).toMatchObject({ state: 'diff', counted: 3, diff: -1, diffValue: -10 })
  })
})
