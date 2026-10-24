import { beErrorCodeName } from '@/api/adapters/be-error-code-names'
import { apiError } from './crud-handlers'

/** HTTP status theo mã lỗi số của BE (`error-code.ts`) — chỉ các mã mà mock user/role/branch dùng tới. */
const STATUS_OF: Record<number, number> = {
  1002: 400, 1600: 400, 1601: 400, 1602: 400, 1603: 400,
  1100: 401,
  1004: 403, 1500: 403, 1504: 403, 1505: 403, 1506: 403, 1507: 403, 1508: 403, 1509: 403, 1604: 403, 1605: 403,
  1001: 404, 1200: 404, 1502: 404,
  1510: 409,
}

/**
 * Lỗi mock theo MÃ SỐ của BE. Trả đúng dạng FE (`{ code: chuỗi, message }`) như mọi mock khác:
 * `code` lấy từ bảng `be-error-code-names` nên khớp với những gì `toFeApiError` tạo ra khi chạy BE thật.
 */
export const beError = (errorCode: number, message: string) =>
  apiError(STATUS_OF[errorCode] ?? 400, beErrorCodeName(errorCode), message)
