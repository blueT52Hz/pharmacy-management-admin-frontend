import { describe, expect, it } from 'vitest'
import { pendingConflictCount } from './drug-sync-errors'

describe('pendingConflictCount', () => {
  it('mới + còn từ trước, không cộng tự hết', () => {
    expect(
      pendingConflictCount({ conflictsNew: 2, conflictsCarried: 3, conflictsAutoClosed: 9, conflicts: 20 })
    ).toBe(5)
  })

  it('chỉ có tự hết → 0 (không rơi về conflicts)', () => {
    expect(
      pendingConflictCount({ conflictsNew: 0, conflictsCarried: 0, conflictsAutoClosed: 4, conflicts: 4 })
    ).toBe(0)
  })

  it('đợt cũ thiếu cả 3 số phân loại: lấy conflicts', () => {
    expect(pendingConflictCount({ conflicts: 7 })).toBe(7)
    expect(pendingConflictCount({})).toBe(0)
  })
})
