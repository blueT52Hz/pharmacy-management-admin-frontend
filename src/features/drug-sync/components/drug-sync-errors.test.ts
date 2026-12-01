import { describe, expect, it } from 'vitest'
import { isConflictCountLive, pendingConflictCount } from './drug-sync-errors'

describe('pendingConflictCount', () => {
  it('đợt đang chạy (3 số = 0): lấy conflicts, live', () => {
    for (const status of ['QUEUED', 'FETCHING', 'APPLYING'] as const) {
      const run = { status, conflictsNew: 0, conflictsCarried: 0, conflictsAutoClosed: 0, conflicts: 120 }
      expect(pendingConflictCount(run)).toBe(120)
      expect(isConflictCountLive(run)).toBe(true)
    }
  })

  it('đợt đã xong, duyệt tay hết xung đột: 3 số = 0 → 0, không rơi về conflicts', () => {
    const run = { status: 'SUCCEEDED' as const, conflictsNew: 0, conflictsCarried: 0, conflictsAutoClosed: 0, conflicts: 5 }
    expect(pendingConflictCount(run)).toBe(0)
    expect(isConflictCountLive(run)).toBe(false)
  })

  it('đợt xong chỉ có tự hết → 0', () => {
    expect(
      pendingConflictCount({ status: 'SUCCEEDED', conflictsNew: 0, conflictsCarried: 0, conflictsAutoClosed: 4, conflicts: 4 })
    ).toBe(0)
  })

  it('đợt xong: mới + còn từ trước, không cộng tự hết', () => {
    expect(
      pendingConflictCount({ status: 'SUCCEEDED', conflictsNew: 2, conflictsCarried: 3, conflictsAutoClosed: 9, conflicts: 20 })
    ).toBe(5)
  })

  it('PAUSED/FAILED/CANCELLED: mới + còn từ trước', () => {
    for (const status of ['PAUSED', 'FAILED', 'CANCELLED'] as const)
      expect(pendingConflictCount({ status, conflictsNew: 1, conflictsCarried: 2, conflicts: 9 })).toBe(3)
  })

  it('thiếu dữ liệu → 0', () => {
    expect(pendingConflictCount({})).toBe(0)
  })
})
