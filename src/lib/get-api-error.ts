import { AxiosError } from 'axios'
import { apiErrorSchema, type ApiError } from '@/api/contract'

/** Đọc lỗi nghiệp vụ { code, message, details } từ response; null nếu không phải lỗi từ API. */
export function getApiError(error: unknown): ApiError | null {
  if (!(error instanceof AxiosError)) return null
  const parsed = apiErrorSchema.safeParse(error.response?.data)
  return parsed.success ? parsed.data : null
}

/** Lỗi 403 (không có quyền) — màn hình báo cáo/nhật ký hiện thông báo thay vì lỗi đỏ. */
export function isForbiddenError(error: unknown): boolean {
  return error instanceof AxiosError && error.response?.status === 403
}
