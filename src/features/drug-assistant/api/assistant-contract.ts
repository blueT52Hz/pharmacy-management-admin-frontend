import { z } from 'zod'
import { nluFiltersSchema, type NluFilters } from '@/api/contract'

/**
 * Hợp đồng v1 với RAG service (qua BE `/assistant/*`), chi tiết: plans/261105-0118-pos-rag-assistant/design.md.
 * Baseline và bản RAG hoàn chỉnh cùng tuân theo — FE chỉ đọc theo hợp đồng, không biết đang chạy pipeline nào.
 * Schema cố ý "rộng" (default, bỏ qua khoá lạ) để pipeline mới thêm trường không làm FE vỡ.
 */

const metadataValue = z.union([z.string(), z.number(), z.boolean(), z.null()])

export const assistantSourceSchema = z.object({
  id: z.string(),
  title: z.string(),
  section: z.string().default(''),
  snippet: z.string().default(''),
  score: z.number().nullable().default(null),
  /** Trường riêng từng nguồn (NDC, NSX, số đăng ký…): FE hiện nguyên `khoá: giá trị`. */
  metadata: z.record(z.string(), metadataValue).default({}),
})
export type AssistantSource = z.infer<typeof assistantSourceSchema>

export const assistantInfoSchema = z.object({
  pipeline: z.string(),
  version: z.string().default('1'),
  features: z
    .object({ history: z.boolean().optional(), feedback: z.boolean().optional() })
    .default({}),
  stats: z.record(z.string(), z.number()).default({}),
  suggestions: z.array(z.string()).default([]),
})
export type AssistantInfo = z.infer<typeof assistantInfoSchema>

export interface AssistantTurn {
  role: 'user' | 'assistant'
  content: string
  /** Câu hỏi cũ: mục đã `@`, để câu hỏi tiếp vẫn có đúng id. */
  mentions?: AssistantMention[]
}

/** Lệnh `/` chế độ thật hiểu được (AI buộc dùng công cụ tương ứng). */
export const REAL_MODE_COMMANDS = ['tim-thuoc', 'tim-san-pham', 'tuong-tac', 'ton-kho'] as const
export type AssistantCommand = (typeof REAL_MODE_COMMANDS)[number]

/** Thuốc hoặc khách được nhắc đến bằng `@` trong câu hỏi. */
export interface AssistantMention {
  type: 'drug' | 'customer'
  id: string
  /** Tên đúng như trong câu hỏi, không kèm `@`. */
  label: string
  /** Chỉ khách: mã khách (KH000123), hiện ở chip "Đang xem hồ sơ". Không gửi lên BE trong `mentions`. */
  code?: string
  /** Chỉ khách: SĐT tra cứu tại quầy khi khách chưa liên kết chi nhánh. Chỉ gửi qua `customer`. */
  lookupPhone?: string
}

/** Khách đang xem hồ sơ trong chat; BE kiểm quyền xem ở mỗi lượt. */
export interface AssistantCustomerRef {
  id: string
  lookupPhone?: string
}

export interface AssistantChatInput {
  question: string
  mentions?: AssistantMention[]
  /** Các lượt trước, cũ → mới, để trợ lý nhớ ngữ cảnh hội thoại. */
  history: AssistantTurn[]
  /** Hàng trong giỏ đang mở, mỗi dòng giỏ một mục kèm nhãn "Mua cho". */
  cart?: { productId: string; forWhom?: string }[]
  /** Khách đang xem hồ sơ (cho công cụ xem hồ sơ khách). */
  customer?: AssistantCustomerRef
  command?: AssistantCommand
  topK?: number
  /** Có khi lưu lịch sử ở BE: id cuộc trò chuyện và id dòng trả lời đều do FE sinh. */
  conversationId?: string
  answerMessageId?: string
  /** true = cuộc chưa được server xác nhận, BE được phép tạo. */
  newConversation?: boolean
}

export type AssistantRating = 'up' | 'down'

const statusData = z.object({ stage: z.string().default(''), label: z.string() })
const sourcesData = z.object({ sources: z.array(assistantSourceSchema) })
const deltaData = z.object({ text: z.string() })
const doneData = z.object({ answerId: z.string().nullable().default(null) })
const errorData = z.object({ message: z.string() })
const toolStartData = z.object({ callId: z.string(), name: z.string(), label: z.string() })
/** Kết quả gốc của một công cụ AI đã gọi; `data` được từng khung hiển thị tự kiểm. */
export const assistantToolResultSchema = z.object({
  callId: z.string(),
  name: z.string(),
  ok: z.boolean().default(false),
  data: z.unknown().optional(),
  error: z.string().optional(),
  /** BE không lưu `data` vì quá lớn (chỉ có khi mở lại lịch sử). */
  truncated: z.boolean().optional(),
})
export type AssistantToolResult = z.infer<typeof assistantToolResultSchema>

/** Vết một lời gọi công cụ; chỉ super admin nhận được. */
export const assistantToolDebugSchema = z.object({
  callId: z.string(),
  name: z.string(),
  arguments: z.string().default(''),
  result: z.string().default(''),
  refused: z.boolean().default(false),
  truncated: z.boolean().default(false),
})
export type AssistantToolDebug = z.infer<typeof assistantToolDebugSchema>

/** Câu hỏi là yêu cầu tìm thuốc: trợ lý trả BỘ LỌC, FE tự áp vào danh mục để tồn/giá chỉ có một nguồn. */
const drugSearchData = z.object({ filters: nluFiltersSchema, recommended: z.boolean().optional() })

export type AssistantStreamEvent =
  | ({ type: 'status' } & z.infer<typeof statusData>)
  | ({ type: 'sources' } & z.infer<typeof sourcesData>)
  | ({ type: 'delta' } & z.infer<typeof deltaData>)
  | ({ type: 'done' } & z.infer<typeof doneData>)
  | ({ type: 'error' } & z.infer<typeof errorData>)
  | ({ type: 'tool-start' } & z.infer<typeof toolStartData>)
  | ({ type: 'tool-result' } & AssistantToolResult)
  | ({ type: 'tool-debug' } & AssistantToolDebug)
  | { type: 'drug-search'; filters: NluFilters; recommended?: boolean }

/** Nguồn câu trả lời: stream SSE thật và bản mock cùng một chữ ký. */
export type AssistantStream = (input: AssistantChatInput, signal: AbortSignal) => AsyncGenerator<AssistantStreamEvent>

const EVENT_SCHEMAS = {
  status: statusData,
  sources: sourcesData,
  delta: deltaData,
  done: doneData,
  error: errorData,
  'drug-search': drugSearchData,
  'tool-start': toolStartData,
  'tool-result': assistantToolResultSchema,
  'tool-debug': assistantToolDebugSchema,
}
type AssistantEventName = keyof typeof EVENT_SCHEMAS

// Không dùng `in` (tên như "toString" lọt qua prototype); `Object.hasOwn` cần lib ES2022, tsconfig đang ES2020.
const isKnownEvent = (event: string): event is AssistantEventName =>
  Object.prototype.hasOwnProperty.call(EVENT_SCHEMAS, event)

/**
 * Một sự kiện SSE thô → sự kiện có kiểu. Tên sự kiện lạ (pipeline sau thêm) trả `null` để bỏ qua,
 * không coi là lỗi; data sai dạng của sự kiện đã biết thì báo lỗi rõ.
 */
export function toAssistantEvent(event: string, data: string): AssistantStreamEvent | null {
  if (!isKnownEvent(event)) return null
  const schema = EVENT_SCHEMAS[event]
  let json: unknown
  try {
    json = JSON.parse(data)
  } catch {
    return { type: 'error', message: `Trợ lý trả sự kiện "${event}" không phải JSON` }
  }
  const parsed = schema.safeParse(json)
  if (!parsed.success) return { type: 'error', message: `Trợ lý trả sự kiện "${event}" sai định dạng` }
  return { type: event, ...parsed.data } as AssistantStreamEvent
}
