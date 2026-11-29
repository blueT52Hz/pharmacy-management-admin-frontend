/** Nhãn trường của nhật ký `SYSTEM_SETTING.UPDATED`: BE ghi before/after theo tên "nhóm.trường" của cấu hình OCR. */
export const BE_AUDIT_SYSTEM_SETTING_FIELD_LABELS: Record<string, string> = {
  engine: 'Engine OCR',
  'vision.apiKey': 'API key Vision',
  'vision.timeoutSeconds': 'Timeout Vision (giây)',
  'extraction.provider': 'Provider trích xuất',
  'extraction.model': 'Model trích xuất',
  'extraction.baseUrl': 'URL API trích xuất',
  'extraction.apiKey': 'API key trích xuất',
  'extraction.timeoutSeconds': 'Timeout trích xuất (giây)',
  'sectionSplit.enabled': 'Tách đoạn theo tiêu đề',
  'sectionSplit.minFound': 'Số tiêu đề tối thiểu',
  'image.maxSide': 'Cạnh ảnh tối đa (px)',
  'image.quality': 'Chất lượng WebP',
  'feedback.minorEditThreshold': 'Ngưỡng sửa nhẹ',
  sourceUrl: 'URL API CSDL Dược',
  syncConcurrency: 'Số trang tải song song',
  syncRps: 'Số request mỗi giây tối đa',
}
