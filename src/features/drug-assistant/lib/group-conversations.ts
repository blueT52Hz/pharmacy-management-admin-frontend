import { vnDayStartIso, vnTodayIso, addDaysIso, formatVnDate, formatVnTime } from '@/lib/vn-time'
import type { Conversation } from './chat-history-store'

export interface ConversationGroup {
  label: 'Hôm nay' | 'Hôm qua' | 'Cũ hơn'
  items: Conversation[]
}

/** Nhóm theo ngày lịch giờ VN (không theo 24 giờ), mới cập nhật nằm trên; bỏ nhóm rỗng. */
export function groupByDay(conversations: Conversation[], now: Date): ConversationGroup[] {
  const todayYmd = vnTodayIso(now)
  const today = Date.parse(vnDayStartIso(todayYmd))
  const yesterday = Date.parse(vnDayStartIso(addDaysIso(todayYmd, -1)))
  const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt)
  const groups: ConversationGroup[] = [
    { label: 'Hôm nay', items: sorted.filter((c) => c.updatedAt >= today) },
    { label: 'Hôm qua', items: sorted.filter((c) => c.updatedAt >= yesterday && c.updatedAt < today) },
    { label: 'Cũ hơn', items: sorted.filter((c) => c.updatedAt < yesterday) },
  ]
  return groups.filter((g) => g.items.length > 0)
}

/** Trong hôm nay / hôm qua chỉ cần giờ; cũ hơn thì ghi ngày (dd/MM) — theo giờ VN. */
export function formatConversationTime(updatedAt: number, label: ConversationGroup['label']) {
  return label === 'Cũ hơn' ? formatVnDate(updatedAt).slice(0, 5) : formatVnTime(updatedAt)
}
