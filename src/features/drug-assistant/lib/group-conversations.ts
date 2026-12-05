import { vnDayStartIso, vnTodayIso, addDaysIso, formatVnDate, formatVnTime } from '@/lib/vn-time'

export interface ConversationGroup<T> {
  label: 'Hôm nay' | 'Hôm qua' | 'Cũ hơn'
  items: T[]
}

/** Nhóm theo ngày lịch giờ VN (không theo 24 giờ), mới cập nhật nằm trên; bỏ nhóm rỗng. */
export function groupByDay<T extends { updatedAt: number }>(conversations: T[], now: Date): ConversationGroup<T>[] {
  const todayYmd = vnTodayIso(now)
  const today = Date.parse(vnDayStartIso(todayYmd))
  const yesterday = Date.parse(vnDayStartIso(addDaysIso(todayYmd, -1)))
  const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt)
  const groups: ConversationGroup<T>[] = [
    { label: 'Hôm nay', items: sorted.filter((c) => c.updatedAt >= today) },
    { label: 'Hôm qua', items: sorted.filter((c) => c.updatedAt >= yesterday && c.updatedAt < today) },
    { label: 'Cũ hơn', items: sorted.filter((c) => c.updatedAt < yesterday) },
  ]
  return groups.filter((g) => g.items.length > 0)
}

/** Trong hôm nay / hôm qua chỉ cần giờ; cũ hơn thì ghi ngày (dd/MM) - theo giờ VN. */
export function formatConversationTime(updatedAt: number, label: ConversationGroup<unknown>['label']) {
  return label === 'Cũ hơn' ? formatVnDate(updatedAt).slice(0, 5) : formatVnTime(updatedAt)
}
