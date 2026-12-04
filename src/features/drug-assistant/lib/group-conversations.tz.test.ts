import { describe, expect, it } from 'vitest'
import { formatConversationTime, groupByDay } from './group-conversations'
import type { Conversation } from './chat-history-store'

const conv = (id: string, iso: string) => ({ id, updatedAt: Date.parse(iso) }) as unknown as Conversation

// Chạy dưới America/New_York: "Hôm nay/Hôm qua" phải theo ngày lịch giờ VN.
describe('groupByDay theo giờ VN', () => {
  it('chia nhóm theo ngày VN dù múi giờ máy khác', () => {
    const now = new Date('2026-12-04T18:30:00Z') // 05/12 01:30 VN (04/12 13:30 New York)
    const groups = groupByDay(
      [
        conv('a', '2026-12-04T17:30:00Z'), // 05/12 00:30 VN -> hôm nay
        conv('b', '2026-12-04T16:59:00Z'), // 04/12 23:59 VN -> hôm qua
        conv('c', '2026-12-03T16:59:00Z'), // 03/12 23:59 VN -> cũ hơn
      ],
      now
    )
    expect(groups.map((g) => [g.label, g.items.map((c) => c.id)])).toEqual([
      ['Hôm nay', ['a']],
      ['Hôm qua', ['b']],
      ['Cũ hơn', ['c']],
    ])
  })

  it('định dạng giờ/ngày theo VN', () => {
    const t = Date.parse('2026-12-04T17:30:00Z')
    expect(formatConversationTime(t, 'Hôm nay')).toBe('00:30')
    expect(formatConversationTime(t, 'Cũ hơn')).toBe('05/12')
  })
})
