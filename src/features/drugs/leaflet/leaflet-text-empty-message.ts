import type { DrugLeafletDraftSummary } from '@/api/contract'

/** Gợi ý riêng cho DOCX: file chỉ có ảnh bên trong thì máy không đọc được chữ. */
export const DOCX_TEXT_EMPTY_HINT = 'DOCX chỉ đọc chữ, không đọc ảnh bên trong. Hãy xuất sang PDF rồi tải lại.'

/** Cảnh báo khi bản nháp không đọc được chữ, theo loại file. */
export function textEmptyMessage(fileKind: DrugLeafletDraftSummary['fileKind']): string {
  return fileKind === 'DOCX' ? `Không đọc được chữ - ${DOCX_TEXT_EMPTY_HINT}` : 'Không đọc được chữ từ file'
}
