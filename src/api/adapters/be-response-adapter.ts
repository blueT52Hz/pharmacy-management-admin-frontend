import type { ApiError } from '@/api/contract'
import { beErrorCodeName } from './be-error-code-names'

/**
 * Chuyển hình dạng response của BE về hình dạng FE đang dùng. Mock không bọc envelope và đã trả lỗi
 * đúng dạng FE, nên mọi hàm ở đây nhận diện theo hình dạng: không khớp thì trả nguyên.
 */

type BeEnvelope = { data: unknown; errorCode: number; traceId?: string }
type BeErrorBody = { message: string; errorCode: number; code?: number; statusCode?: number; details?: unknown }

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

const isBeEnvelope = (v: unknown): v is BeEnvelope =>
  isObject(v) && 'data' in v && typeof v.errorCode === 'number' && 'traceId' in v

const isBeErrorBody = (v: unknown): v is BeErrorBody =>
  isObject(v) && typeof v.errorCode === 'number' && typeof v.message === 'string'

/** `{ data, errorCode, traceId }` → `data`. */
export function unwrapBeEnvelope(body: unknown): unknown {
  return isBeEnvelope(body) ? body.data : body
}

/** `{ message, errorCode: số, details? }` → `{ code: chuỗi, message, details? }` theo `apiErrorSchema` (giữ `details` cho lỗi trùng số đăng ký). */
export function toFeApiError(body: unknown): unknown {
  if (!isBeErrorBody(body)) return body
  return {
    code: beErrorCodeName(body.code ?? body.errorCode),
    message: body.message,
    ...(body.details !== undefined && { details: body.details }),
  } satisfies ApiError
}
