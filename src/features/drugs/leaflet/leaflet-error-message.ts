import { getApiError } from '@/lib/get-api-error'

/** Thông điệp tiếng Việt cho lỗi tải ảnh/thử lại bản nháp: 1612 OCR tắt, 1613 ảnh bị từ chối. */
export function leafletErrorMessage(error: unknown): string {
  const e = getApiError(error)
  if (e?.code === 'OCR_SERVICE_UNAVAILABLE') {
    return 'Dịch vụ đọc ảnh đang tạm ngưng, vui lòng thử lại sau ít phút.'
  }
  if (e?.code === 'DRUG_LEAFLET_IMAGE_REJECTED') {
    return 'Có ảnh không đọc được hoặc không hợp lệ, vui lòng kiểm tra lại ảnh và thử lại.'
  }
  return e?.message ?? 'Đã có lỗi xảy ra!'
}
