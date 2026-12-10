import { create } from 'zustand'
import type { NluFilters } from '@/api/contract'
import { useAuthStore } from '@/stores/auth-store'
import type {
  AssistantMention,
  AssistantRating,
  AssistantSource,
  AssistantToolDebug,
  AssistantToolResult,
} from '../api/assistant-contract'
import { sampleConversations } from './chat-history-samples'

/**
 * Kho hội thoại trong bộ nhớ (không ghi nội dung chat xuống máy quầy).
 * Chế độ mock: đây là toàn bộ lịch sử. Chế độ thật: lịch sử nằm ở BE, kho này chỉ giữ cuộc đang mở.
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
  /** Kết quả các công cụ AI đã gọi, theo thứ tự nhận. */
  toolResults?: AssistantToolResult[]
  /** Vết gọi công cụ; chỉ có với super admin. */
  debugTrace?: AssistantToolDebug[]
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
  source: ConversationSource
  /** Server đã xác nhận có cuộc này (tải về, hoặc đã nhận được luồng trả lời). */
  saved?: boolean
}

export type ConversationSource = 'mock' | 'server'

/** UUID v4. `crypto.randomUUID` chỉ có ở secure context - máy quầy mở FE qua http://IP-LAN sẽ không có. */
export const newId = (): string => crypto.randomUUID?.() ?? uuidFromRandomValues()

function uuidFromRandomValues() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export const currentOwnerId = () => String(useAuthStore.getState().auth.user?.id ?? '')

interface ChatHistoryState {
  conversations: Conversation[]
  seededOwners: string[]
  seed: (ownerId: string) => void
  append: (conversationId: string, ownerId: string, source: ConversationSource, messages: AssistantMessage[]) => void
  patch: (messageId: string, update: (m: AssistantMessage) => Partial<AssistantMessage>) => void
  remove: (conversationId: string) => void
  /** Đặt cuộc tải từ server vào kho (thay bản cũ nếu có). */
  hydrate: (conversation: Conversation) => void
  markSaved: (conversationId: string) => void
  /** Bỏ bản tại chỗ của cuộc server (không truyền id = tất cả); cuộc mock giữ nguyên. */
  dropServer: (conversationId?: string) => void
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
  append: (conversationId, ownerId, source, messages) =>
    set((s) => {
      const found = s.conversations.find((c) => c.id === conversationId)
      const next: Conversation = found
        ? { ...found, updatedAt: Date.now(), messages: [...found.messages, ...messages] }
        : { id: conversationId, ownerId, source, title: messages[0]?.content ?? '', updatedAt: Date.now(), messages }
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
  hydrate: (conversation) =>
    set((s) => ({ conversations: [conversation, ...s.conversations.filter((c) => c.id !== conversation.id)] })),
  markSaved: (conversationId) =>
    set((s) => ({ conversations: s.conversations.map((c) => (c.id === conversationId ? { ...c, saved: true } : c)) })),
  dropServer: (conversationId) =>
    set((s) => ({
      conversations: s.conversations.filter(
        (c) => c.source !== 'server' || (conversationId !== undefined && c.id !== conversationId)
      ),
    })),
}))
