import type { Conversation } from './chat-history-store'

export interface ConversationGroup {
  label: 'Hôm nay' | 'Hôm qua' | 'Cũ hơn'
  items: Conversation[]
}

/** Nhóm theo ngày lịch (không theo 24 giờ), mới cập nhật nằm trên; bỏ nhóm rỗng. */
export function groupByDay(conversations: Conversation[], now: Date): ConversationGroup[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime()
  const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt)
  const groups: ConversationGroup[] = [
    { label: 'Hôm nay', items: sorted.filter((c) => c.updatedAt >= today) },
    { label: 'Hôm qua', items: sorted.filter((c) => c.updatedAt >= yesterday && c.updatedAt < today) },
    { label: 'Cũ hơn', items: sorted.filter((c) => c.updatedAt < yesterday) },
  ]
  return groups.filter((g) => g.items.length > 0)
}

/** Trong hôm nay / hôm qua chỉ cần giờ; cũ hơn thì ghi ngày. */
export function formatConversationTime(updatedAt: number, label: ConversationGroup['label']) {
  const date = new Date(updatedAt)
  return label === 'Cũ hơn'
    ? date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
    : date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
}
