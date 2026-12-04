import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * Bật/tắt câu trả lời mẫu của Chatbot (Cài đặt → AI). Tắt (mặc định) = hỏi RAG thật qua BE.
 * Lưu trong localStorage nên chỉ áp dụng cho trình duyệt này.
 */
interface AssistantMockPreferenceState {
  mockAnswers: boolean
  setMockAnswers: (mockAnswers: boolean) => void
}

export const useAssistantMockPreferenceStore = create<AssistantMockPreferenceState>()(
  persist(
    (set) => ({
      mockAnswers: false,
      setMockAnswers: (mockAnswers) => set({ mockAnswers }),
    }),
    { name: 'assistant-mock-answers' }
  )
)
