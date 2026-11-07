import { create } from 'zustand'
import type { AssistantRating, AssistantSource } from '../api/assistant-contract'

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
  answerId?: string | null
  error?: string
  rating?: AssistantRating
}

interface AssistantChatState {
  messages: AssistantMessage[]
  /** Stream đang chạy; giữ ở store để đóng/mở lại khung chat vẫn bấm Dừng được. */
  controller: AbortController | null
  append: (...messages: AssistantMessage[]) => void
  patch: (id: string, update: (m: AssistantMessage) => Partial<AssistantMessage>) => void
  setController: (controller: AbortController | null) => void
  clear: () => void
}

/** Hội thoại sống trong bộ nhớ (không persist): reload trang là cuộc mới, đúng tinh thần tra cứu nhanh tại quầy. */
export const useAssistantChatStore = create<AssistantChatState>()((set, get) => ({
  messages: [],
  controller: null,
  append: (...messages) => set((s) => ({ messages: [...s.messages, ...messages] })),
  patch: (id, update) =>
    set((s) => ({ messages: s.messages.map((m) => (m.id === id ? { ...m, ...update(m) } : m)) })),
  setController: (controller) => set({ controller }),
  clear: () => {
    get().controller?.abort()
    set({ messages: [], controller: null })
  },
}))
