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
