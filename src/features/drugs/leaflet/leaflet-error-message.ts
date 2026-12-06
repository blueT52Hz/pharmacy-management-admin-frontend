import { getApiError } from '@/lib/get-api-error'

/** Thông điệp tiếng Việt cho lỗi tải file/thử lại bản nháp: 1612 OCR tắt, 1613 file bị từ chối, 1633 lô nhập hàng loạt bị từ chối (BE nêu lý do). */
export function leafletErrorMessage(error: unknown): string {
  const e = getApiError(error)
  if (e?.code === 'OCR_SERVICE_UNAVAILABLE') {
    return 'Dịch vụ đọc tài liệu đang tạm ngưng, vui lòng thử lại sau ít phút.'
  }
  if (e?.code === 'DRUG_LEAFLET_IMAGE_REJECTED') {
    return e.message || 'File không đọc được hoặc không hợp lệ, vui lòng kiểm tra lại và thử lại.'
  }
  if (e?.code === 'DRUG_LEAFLET_IMPORT_REJECTED') {
    return e.message || 'Lô nhập bị từ chối, vui lòng kiểm tra lại file và thử lại.'
  }
  return e?.message ?? 'Đã có lỗi xảy ra!'
}
