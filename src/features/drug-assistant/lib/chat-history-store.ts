import { create } from 'zustand'
import type { NluFilters } from '@/api/contract'
import { useAuthStore } from '@/stores/auth-store'
import type { AssistantMention, AssistantRating, AssistantSource } from '../api/assistant-contract'
import { sampleConversations } from './chat-history-samples'

/**
 * Kho hội thoại. Đây là phần sẽ thay bằng API khi lịch sử lưu ở DB; bản mock chỉ giữ trong bộ nhớ
 * (không ghi nội dung chat xuống máy quầy), tải lại trang thì về các cuộc mẫu.
 */

export type AssistantMessageStatus = 'streaming' | 'done' | 'stopped' | 'error'

export interface AssistantMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  /** Chỉ tin nhắn của trợ lý. */
  status?: AssistantMessageStatus
  /** Bước pipeline đang chạy (sự kiện `status`), xoá khi bắt đầu có chữ. */
  statusLabel?: string
  sources?: AssistantSource[]
  /** Có khi câu hỏi là tìm thuốc; bỏ chip thì sửa ngay ở đây. */
  drugFilters?: NluFilters
  /** Danh sách thuốc đề xuất (hiện lời dẫn + vài thuốc, không có chip lọc). */
  recommended?: boolean
  /** Câu hỏi: mục được nhắc đến bằng `@`, để "Hỏi lại" gửi đủ. */
  mentions?: AssistantMention[]
  answerId?: string | null
  error?: string
  rating?: AssistantRating
}

export interface Conversation {
  id: string
  ownerId: string
  /** Câu hỏi đầu tiên; giao diện tự cắt một dòng. */
  title: string
  updatedAt: number
  messages: AssistantMessage[]
}

/** `crypto.randomUUID` chỉ có ở secure context - máy quầy mở FE qua http://IP-LAN sẽ không có. */
export const newId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`

export const currentOwnerId = () => String(useAuthStore.getState().auth.user?.id ?? '')

interface ChatHistoryState {
  conversations: Conversation[]
  seededOwners: string[]
  seed: (ownerId: string) => void
  append: (conversationId: string, ownerId: string, messages: AssistantMessage[]) => void
  patch: (messageId: string, update: (m: AssistantMessage) => Partial<AssistantMessage>) => void
  remove: (conversationId: string) => void
}

export const useChatHistoryStore = create<ChatHistoryState>()((set) => ({
  conversations: [],
  seededOwners: [],
  seed: (ownerId) =>
    set((s) =>
      s.seededOwners.includes(ownerId)
        ? s
        : {
            seededOwners: [...s.seededOwners, ownerId],
            conversations: [...s.conversations, ...sampleConversations(ownerId)],
          }
    ),
  append: (conversationId, ownerId, messages) =>
    set((s) => {
      const found = s.conversations.find((c) => c.id === conversationId)
      const next: Conversation = found
        ? { ...found, updatedAt: Date.now(), messages: [...found.messages, ...messages] }
        : { id: conversationId, ownerId, title: messages[0]?.content ?? '', updatedAt: Date.now(), messages }
      return { conversations: [next, ...s.conversations.filter((c) => c.id !== conversationId)] }
    }),
  // Không đổi `updatedAt`: bỏ chip ở cuộc cũ không được làm đảo thứ tự lịch sử.
  patch: (messageId, update) =>
    set((s) => ({
      conversations: s.conversations.map((c) =>
        c.messages.some((m) => m.id === messageId)
          ? { ...c, messages: c.messages.map((m) => (m.id === messageId ? { ...m, ...update(m) } : m)) }
          : c
      ),
    })),
  remove: (conversationId) =>
    set((s) => ({ conversations: s.conversations.filter((c) => c.id !== conversationId) })),
}))
