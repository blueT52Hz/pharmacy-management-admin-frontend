import type { DrugCategory } from '@/api/contract'
import { normalizeVi } from '@/lib/text'
import { parseCommand } from '../lib/composer-commands'
import type { AssistantStream } from './assistant-contract'
import { CAPABILITY_ANSWER, GREETING_RE, MOCK_ANSWERS } from './assistant-mock-answers'
import { answerMentions, runMockCommand, searchByDescription } from './assistant-mock-tools'

/** Giả độ trễ của trợ lý để thấy được trạng thái đang trả lời và nút Dừng. */
const MOCK_DELAY_MS = 400

/** Dấu hiệu câu hỏi kiến thức (đã bỏ dấu); các câu còn lại coi là tìm thuốc. */
const KNOWLEDGE_RE =
  /(lieu dung|lieu luong|chong chi dinh|tuong tac|tac dung phu|tac dung cua|cong dung|cach dung|uong (the nao|nhu the nao|khi nao)|co dung duoc|dung duoc khong|la thuoc gi|than trong|qua lieu)/

/** Cố ý không bịa nội dung y khoa hay nguồn trích dẫn. */
export const KNOWLEDGE_REPLY =
  '**Dữ liệu mẫu.** Trợ lý hỏi đáp chưa được nối trong bản này nên chưa có câu trả lời cho câu hỏi kiến thức. Hãy tra cứu tờ hướng dẫn sử dụng thuốc hoặc hỏi dược sĩ phụ trách.'

/** Câu mẫu để xem giao diện thuốc đề xuất. Chỉ khớp đúng câu này: câu có triệu chứng mà trả danh sách chung sẽ gây hiểu lầm. */
export const RECOMMEND_QUESTION = 'Đề xuất vài thuốc không kê đơn đang còn hàng'

export const RECOMMEND_REPLY =
  '**Dữ liệu mẫu.** Danh sách dưới đây chỉ để xem giao diện: thuốc không kê đơn đang còn hàng, không phải khuyến nghị điều trị. Hỏi kỹ triệu chứng, tiền sử của khách trước khi tư vấn.'

function delay(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const abort = () => reject(new DOMException('Aborted', 'AbortError'))
    if (signal.aborted) return abort()
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      abort()
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

/** Trợ lý mock chạy ngay trong FE (không HTTP). Nối API thật (PHA-55) chỉ cần đổi nguồn stream. */
export function createMockAssistantStream(categories: DrugCategory[]): AssistantStream {
  return async function* mockAssistantStream(input, signal) {
    yield { type: 'status', stage: 'mock', label: 'Đang xử lý...' }
    await delay(MOCK_DELAY_MS, signal)

    const { question } = input
    const asked = normalizeVi(question.trim())
    const canned = GREETING_RE.test(asked)
      ? CAPABILITY_ANSWER
      : MOCK_ANSWERS.find((a) => normalizeVi(a.question) === asked)
    const recommend = asked === normalizeVi(RECOMMEND_QUESTION) || parseCommand(question)?.name === 'de-xuat'

    if (canned) {
      if (canned.sources) yield { type: 'sources', sources: canned.sources }
      yield { type: 'delta', text: canned.content }
    } else if (recommend) {
      yield { type: 'drug-search', filters: { inStockOnly: true }, recommended: true }
      yield { type: 'delta', text: RECOMMEND_REPLY }
    } else {
      const command = runMockCommand(input, categories)
      if (command) yield* command
      else if (KNOWLEDGE_RE.test(asked)) yield { type: 'delta', text: KNOWLEDGE_REPLY }
      else yield* answerMentions(input) ?? searchByDescription(question, categories)
    }
    yield { type: 'done', answerId: null }
  }
}
