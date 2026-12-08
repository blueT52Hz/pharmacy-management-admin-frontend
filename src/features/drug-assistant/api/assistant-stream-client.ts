import { toFeApiError, unwrapBeEnvelope } from '@/api/adapters/be-response-adapter'
import { BASE_URL, getAccessToken, refreshAccessToken } from '@/api/client'
import {
  toAssistantEvent,
  type AssistantChatInput,
  type AssistantMention,
  type AssistantStreamEvent,
} from './assistant-contract'
import { readSseStream } from './read-sse-stream'

/** Khớp giới hạn của BE (AssistantChatRequest). */
const MAX_MENTIONS = 10
const MAX_CART_ITEMS = 50
const MENTION_LABEL_MAX_CHARS = 200

/**
 * Mục thuốc và khách. Mục khách chỉ để BE thay tên khách trong câu hỏi bằng mã khách (tên, SĐT không sang AI);
 * mã khách và SĐT tra cứu không nằm trong mục, SĐT chỉ đi qua trường `customer`.
 */
function chatMentions(mentions: AssistantMention[] | undefined) {
  const items = (mentions ?? [])
    .slice(0, MAX_MENTIONS)
    .map((m) => ({ type: m.type, id: m.id, label: m.label.slice(0, MENTION_LABEL_MAX_CHARS) }))
  return items.length ? items : undefined
}

/** Lỗi trước khi stream bắt đầu (BE từ chối, RAG tắt…) — `message` đã là câu tiếng Việt hiện được cho người dùng. */
export class AssistantRequestError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message)
  }
}

const STATUS_FALLBACK: Record<number, string> = {
  401: 'Phiên đăng nhập đã hết hạn, hãy đăng nhập lại.',
  429: 'Bạn hỏi quá nhanh, vui lòng đợi một chút rồi hỏi tiếp.',
}

/**
 * Hỏi trợ lý, nhận từng sự kiện. Dùng `fetch` thay vì axios vì axios trên trình duyệt không đọc được stream;
 * nên phải tự gắn Bearer và tự refresh token một lần khi gặp 401 (giống interceptor của `api`).
 */
export async function* streamAssistantChat(
  input: AssistantChatInput,
  signal: AbortSignal
): AsyncGenerator<AssistantStreamEvent> {
  let response = await postChat(input, signal)
  if (response.status === 401 && getAccessToken()) {
    // Chỉ nuốt lỗi refresh (rơi xuống báo 401 bên dưới); lỗi mạng của lần gửi lại phải nổi lên đúng bản chất.
    const refreshed = await refreshAccessToken().then(
      () => true,
      () => false
    )
    if (refreshed) response = await postChat(input, signal)
  }
  if (!response.ok || !response.body) throw await readRequestError(response)

  for await (const raw of readSseStream(response.body)) {
    const event = toAssistantEvent(raw.event, raw.data)
    if (event) yield event
  }
}

function postChat(input: AssistantChatInput, signal: AbortSignal) {
  const { question, topK, command, conversationId, answerMessageId, newConversation } = input
  // BE từ chối trường lạ (`forbidNonWhitelisted`) nên dựng đúng từng trường; `undefined` tự rơi khỏi JSON.
  const body = {
    question,
    history: input.history.map((turn) => ({ role: turn.role, content: turn.content, mentions: chatMentions(turn.mentions) })),
    mentions: chatMentions(input.mentions),
    cart: input.cart?.length ? input.cart.slice(0, MAX_CART_ITEMS) : undefined,
    customer: input.customer,
    command,
    topK,
    conversationId,
    answerMessageId,
    newConversation,
  }
  const token = getAccessToken()
  return fetch(`${BASE_URL}/assistant/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
    credentials: 'include',
    signal,
  })
}

async function readRequestError(response: Response): Promise<AssistantRequestError> {
  try {
    // BE trả lỗi dạng `{ message, errorCode }` như mọi route (ErrorException, validation, throttle).
    const body = toFeApiError(unwrapBeEnvelope(await response.json())) as { message?: unknown; code?: unknown }
    const code = typeof body.code === 'string' ? body.code : undefined
    // BE 19/11 (D6): 1610 không lộ chi tiết dịch vụ trợ lý — luôn một câu chung.
    if (code === 'ASSISTANT_UNAVAILABLE') return new AssistantRequestError('Trợ lý đang bận, vui lòng thử lại sau', code)
    if (typeof body.message === 'string' && body.message) return new AssistantRequestError(body.message, code)
  } catch {
    // body không phải JSON (proxy lỗi, BE tắt) → dùng câu mặc định
  }
  return new AssistantRequestError(
    STATUS_FALLBACK[response.status] ?? `Không gọi được trợ lý (HTTP ${response.status}).`
  )
}
