import { create } from 'zustand'
import { useAuthStore } from '@/stores/auth-store'
import type { AssistantMention } from '../api/assistant-contract'
import { useAssistantMockPreferenceStore } from './assistant-mock-preference-store'
import { useChatHistoryStore } from './chat-history-store'

/** Trạng thái phiên của khung chat (không phải dữ liệu hội thoại - phần đó ở `chat-history-store`). */
interface AssistantChatState {
  /** null = cuộc mới chưa có tin nhắn. */
  activeId: string | null
  /** Stream đang chạy; giữ ở store để chuyển tab rồi quay lại vẫn bấm Dừng được. */
  controller: AbortController | null
  /** Chữ đang gõ, giữ ở store để chuyển tab / sang lịch sử không mất. */
  draft: string
  /** Mục `@` đã chọn cho chữ đang gõ. */
  mentions: AssistantMention[]
  addMention: (mention: AssistantMention) => void
  clearMentions: () => void
  view: 'chat' | 'history'
  /** Gắn id cho cuộc vừa tạo từ câu hỏi đầu tiên, không đụng stream hay chữ đang gõ. */
  activate: (id: string) => void
  /** Mở một cuộc (null = cuộc mới). Sang cuộc khác thì dừng câu đang trả lời, phần đã nhận vẫn giữ. */
  open: (id: string | null) => void
  /** Bỏ cuộc đang mở (vd vừa bị xoá) mà vẫn đứng ở màn hiện tại. */
  discardActive: () => void
  showHistory: () => void
  setDraft: (draft: string) => void
  setController: (controller: AbortController | null) => void
  reset: () => void
}

const EMPTY = { activeId: null, controller: null, draft: '', mentions: [] as AssistantMention[] }

/** Rời một cuộc của server thì bỏ bản tại chỗ: mở lại sẽ tải từ BE. */
const leave = (conversationId: string | null) => {
  if (conversationId) useChatHistoryStore.getState().dropServer(conversationId)
}

export const useAssistantChatStore = create<AssistantChatState>()((set, get) => ({
  ...EMPTY,
  view: 'chat',
  activate: (activeId) => set({ activeId }),
  open: (id) => {
    if (id === get().activeId) return set({ view: 'chat' })
    get().controller?.abort()
    leave(get().activeId)
    set({ ...EMPTY, activeId: id, view: 'chat' })
  },
  discardActive: () => {
    get().controller?.abort()
    leave(get().activeId)
    set(EMPTY)
  },
  showHistory: () => set({ view: 'history' }),
  setDraft: (draft) => set({ draft }),
  addMention: (mention) =>
    set((s) => ({ mentions: [...s.mentions.filter((m) => m.label !== mention.label), mention] })),
  clearMentions: () => set({ mentions: [] }),
  setController: (controller) => set({ controller }),
  reset: () => {
    get().controller?.abort()
    useChatHistoryStore.getState().dropServer()
    set({ ...EMPTY, view: 'chat' })
  },
}))

// Máy quầy dùng chung: đổi tài khoản thì không giữ cuộc đang mở hay chữ đang gõ của người trước.
useAuthStore.subscribe((state, previous) => {
  if (state.auth.user?.id !== previous.auth.user?.id) useAssistantChatStore.getState().reset()
})

// Đổi công tắc mock là đổi nguồn lịch sử: dừng câu đang trả lời và về cuộc mới.
useAssistantMockPreferenceStore.subscribe((state, previous) => {
  if (state.mockAnswers !== previous.mockAnswers) useAssistantChatStore.getState().reset()
})
