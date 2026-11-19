import { AxiosError } from 'axios'

/** Id toast chung: nhiều truy vấn cùng lỗi 5xx chỉ hiện MỘT thông báo. */
export const SERVER_ERROR_TOAST_ID = 'server-error'

/**
 * F5 (20/11): truy vấn lỗi 5xx KHÔNG điều hướng sang /500 nữa — trước đây bản production đá người dùng khỏi màn
 * đang làm (POS mất giỏ). Từng màn tự hiện lỗi của nó; ở đây chỉ trả câu báo chung (null = không phải lỗi máy chủ).
 */
export function serverErrorMessage(error: unknown): string | null {
  if (!(error instanceof AxiosError)) return null
  const status = error.response?.status ?? 0
  return status >= 500
    ? 'Máy chủ đang gặp lỗi, một phần dữ liệu chưa tải được. Vui lòng thử lại sau.'
    : null
}

/** Số lần thử lại tối đa của truy vấn (F13). */
export const QUERY_MAX_RETRIES = 2

/**
 * F13 (20/11): MỘT luật thử lại cho cả dev và prod — chỉ lỗi tạm thời (mất mạng, 5xx), tối đa 2 lần. Trước: dev không
 * thử lại bao giờ, prod thử 4 lần với MỌI lỗi kể cả 400/404/409 (vô ích, làm chậm hiện lỗi). 429 không thử lại ngay
 * (đã bị giới hạn tần suất — thử lại chỉ làm nặng thêm).
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= QUERY_MAX_RETRIES) return false
  if (!(error instanceof AxiosError)) return false
  const status = error.response?.status
  return status === undefined || status >= 500
}
