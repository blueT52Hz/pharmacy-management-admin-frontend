import { useCallback } from 'react'
import { useAuthStore } from '@/stores/auth-store'
import type { AssistantMention, AssistantStream, AssistantTurn } from '../api/assistant-contract'
import { AssistantRequestError } from '../api/assistant-stream-client'
import { useAssistantChatStore } from './assistant-chat-store'
import { currentOwnerId, newId, useChatHistoryStore, type AssistantMessage } from './chat-history-store'

/** Số lượt gần nhất gửi kèm làm history (BE nhận tối đa 20) — đủ cho viết lại câu hỏi mà payload vẫn nhẹ. */
const HISTORY_TURNS = 10
const TURN_MAX_CHARS = 8000
const NO_MESSAGES: AssistantMessage[] = []

/**
 * Chỉ lấy cặp hỏi–đáp đã trả lời xong (kể cả bị Dừng nhưng có chữ). Câu hỏi lỗi bị bỏ cả cặp,
 * để pipeline không viết lại câu hỏi mới dựa trên một câu chưa có lời đáp.
 */
function buildHistory(messages: AssistantMessage[]): AssistantTurn[] {
  const turns: AssistantTurn[] = []
  for (let i = 0; i + 1 < messages.length; i++) {
    const [question, answer] = [messages[i], messages[i + 1]]
    const answered = answer.status === 'done' || (answer.status === 'stopped' && answer.content.trim() !== '')
    if (question.role !== 'user' || answer.role !== 'assistant' || !answered) continue
    turns.push(
      { role: 'user', content: question.content.slice(0, TURN_MAX_CHARS) },
      { role: 'assistant', content: answer.content.slice(0, TURN_MAX_CHARS) }
    )
    i++
  }
  return turns.slice(-HISTORY_TURNS)
}

const findConversation = (id: string | null, ownerId: string) =>
  useChatHistoryStore.getState().conversations.find((c) => c.id === id && c.ownerId === ownerId)

export function useAssistantChat(stream: AssistantStream) {
  const ownerId = useAuthStore((s) => String(s.auth.user?.id ?? ''))
  const activeId = useAssistantChatStore((s) => s.activeId)
  const conversation = useChatHistoryStore((s) =>
    s.conversations.find((c) => c.id === activeId && c.ownerId === ownerId)
  )
  const busy = useAssistantChatStore((s) => s.controller !== null)

  const ask = useCallback(async (text: string, mentions: AssistantMention[] = []) => {
    const session = useAssistantChatStore.getState()
    const question = text.trim()
    if (!question || session.controller) return

    const owner = currentOwnerId()
    const current = findConversation(session.activeId, owner)
    const conversationId = current?.id ?? newId()
    const history = buildHistory(current?.messages ?? [])
    const replyId = newId()
    useChatHistoryStore.getState().append(conversationId, owner, [
      { id: newId(), role: 'user', content: question, mentions },
      { id: replyId, role: 'assistant', content: '', status: 'streaming', statusLabel: 'Đang gửi câu hỏi...' },
    ])
    session.activate(conversationId)
    const controller = new AbortController()
    session.setController(controller)
    // Vá theo id tin nhắn: đã chuyển sang cuộc khác thì vẫn ghi đúng cuộc cũ; cuộc bị xoá thì không làm gì.
    const patch = (update: (m: AssistantMessage) => Partial<AssistantMessage>) =>
      useChatHistoryStore.getState().patch(replyId, update)

    try {
      for await (const event of stream({ question, history, mentions }, controller.signal)) {
        if (event.type === 'status') patch(() => ({ statusLabel: event.label }))
        else if (event.type === 'drug-search') patch(() => ({ drugFilters: event.filters, recommended: event.recommended }))
        else if (event.type === 'sources') patch(() => ({ sources: event.sources }))
        else if (event.type === 'delta') patch((m) => ({ content: m.content + event.text, statusLabel: undefined }))
        else if (event.type === 'done') patch(() => ({ status: 'done', answerId: event.answerId, statusLabel: undefined }))
        else {
          // Hợp đồng: `error` kết thúc câu trả lời — dừng đọc để `done` phía sau không ghi đè thông báo lỗi.
          patch(() => ({ status: 'error', error: event.message, statusLabel: undefined }))
          controller.abort()
          break
        }
      }
      // Stream đóng mà không có `done`/`error` (server dừng đột ngột): giữ phần đã nhận, coi như xong.
      patch((m) => (m.status === 'streaming' ? { status: 'done', statusLabel: undefined } : {}))
    } catch (error) {
      if (controller.signal.aborted) {
        patch((m) => (m.status === 'streaming' ? { status: 'stopped', statusLabel: undefined } : {}))
      } else {
        const message =
          error instanceof AssistantRequestError ? error.message : 'Mất kết nối tới trợ lý. Kiểm tra mạng hoặc BE.'
        patch(() => ({ status: 'error', error: message, statusLabel: undefined }))
      }
    } finally {
      // Mở cuộc khác giữa chừng đã thay controller; chỉ gỡ khi vẫn là stream này.
      if (useAssistantChatStore.getState().controller === controller) {
        useAssistantChatStore.getState().setController(null)
      }
    }
  }, [stream])

  const stop = useCallback(() => useAssistantChatStore.getState().controller?.abort(), [])

  return { conversation, messages: conversation?.messages ?? NO_MESSAGES, busy, ask, stop }
}
