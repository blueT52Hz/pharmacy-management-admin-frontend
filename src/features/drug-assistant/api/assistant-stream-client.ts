import { toFeApiError, unwrapBeEnvelope } from '@/api/adapters/be-response-adapter'
import { BASE_URL, getAccessToken, refreshAccessToken } from '@/api/client'
import { toAssistantEvent, type AssistantChatInput, type AssistantStreamEvent } from './assistant-contract'
import { readSseStream } from './read-sse-stream'

/** Lỗi trước khi stream bắt đầu (BE từ chối, RAG tắt…) — `message` đã là câu tiếng Việt hiện được cho người dùng. */
export class AssistantRequestError extends Error {}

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
  if (!response.ok || !response.body) throw new AssistantRequestError(await readErrorMessage(response))

  for await (const raw of readSseStream(response.body)) {
    const event = toAssistantEvent(raw.event, raw.data)
    if (event) yield event
  }
}

function postChat({ question, history, topK }: AssistantChatInput, signal: AbortSignal) {
  const token = getAccessToken()
  return fetch(`${BASE_URL}/assistant/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    // BE từ chối trường lạ (`forbidNonWhitelisted`): `mentions` chỉ bản mock hiểu nên không gửi.
    body: JSON.stringify({ question, history, topK }),
    credentials: 'include',
    signal,
  })
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    // BE trả lỗi dạng `{ message, errorCode }` như mọi route (ErrorException, validation, throttle).
    const body = toFeApiError(unwrapBeEnvelope(await response.json())) as { message?: unknown; code?: unknown }
    // BE 19/11 (D6): 1610 không lộ chi tiết dịch vụ trợ lý — luôn một câu chung.
    if (body.code === 'ASSISTANT_UNAVAILABLE') return 'Trợ lý đang bận, vui lòng thử lại sau'
    if (typeof body.message === 'string' && body.message) return body.message
  } catch {
    // body không phải JSON (proxy lỗi, BE tắt) → dùng câu mặc định
  }
  return STATUS_FALLBACK[response.status] ?? `Không gọi được trợ lý (HTTP ${response.status}).`
}
