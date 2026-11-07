import { useCallback } from 'react'
import type { AssistantTurn } from '../api/assistant-contract'
import { AssistantRequestError, streamAssistantChat } from '../api/assistant-stream-client'
import { useAssistantChatStore, type AssistantMessage } from './assistant-chat-store'

/** Số lượt gần nhất gửi kèm làm history (BE nhận tối đa 20) — đủ cho viết lại câu hỏi mà payload vẫn nhẹ. */
const HISTORY_TURNS = 10
const TURN_MAX_CHARS = 8000

/** `crypto.randomUUID` chỉ có ở secure context — máy quầy mở FE qua http://IP-LAN sẽ không có. */
const newMessageId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`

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

export function useAssistantChat() {
  const messages = useAssistantChatStore((s) => s.messages)
  const busy = useAssistantChatStore((s) => s.controller !== null)
  const clear = useAssistantChatStore((s) => s.clear)

  const ask = useCallback(async (text: string) => {
    const store = useAssistantChatStore.getState()
    const question = text.trim()
    if (!question || store.controller) return

    const history = buildHistory(store.messages)
    const replyId = newMessageId()
    store.append(
      { id: newMessageId(), role: 'user', content: question },
      { id: replyId, role: 'assistant', content: '', status: 'streaming', statusLabel: 'Đang gửi câu hỏi...' }
    )
    const controller = new AbortController()
    store.setController(controller)
    const patch = (update: Parameters<typeof store.patch>[1]) => useAssistantChatStore.getState().patch(replyId, update)

    try {
      for await (const event of streamAssistantChat({ question, history }, controller.signal)) {
        if (event.type === 'status') patch(() => ({ statusLabel: event.label }))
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
      // `clear()` giữa chừng đã thay controller; chỉ gỡ khi vẫn là stream này.
      if (useAssistantChatStore.getState().controller === controller) store.setController(null)
    }
  }, [])

  const stop = useCallback(() => useAssistantChatStore.getState().controller?.abort(), [])

  return { messages, busy, ask, stop, clear }
}
