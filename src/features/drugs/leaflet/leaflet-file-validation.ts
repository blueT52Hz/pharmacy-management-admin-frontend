import { BYTES_PER_MIB, type LeafletUploadLimits } from '@/api/contract'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
const ALLOWED_EXT = /\.(jpe?g|png|webp|heic|heif)$/i
const DOCX_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

/** Thuộc `accept` của input file. */
export const LEAFLET_ACCEPT = `image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif,application/pdf,.pdf,${DOCX_TYPE},.docx`

/** HEIC/HEIF: trình duyệt không xem trước được (một số còn trả type rỗng) nên nhận theo đuôi file. */
export const isHeicFile = (f: File) => /\.(heic|heif)$/i.test(f.name) || /^image\/hei[cf]$/.test(f.type)

/** PDF/DOCX; type tuỳ hệ điều hành nên xét cả đuôi file. BE kiểm lại bằng nội dung file. */
export const isLeafletDocument = (f: File) =>
  f.type === 'application/pdf' || f.type === DOCX_TYPE || /\.(pdf|docx)$/i.test(f.name)

export type LeafletFileError = { file: File; reason: string }

type FileLimits = Pick<LeafletUploadLimits, 'maxImageMb' | 'maxDocumentMb'>

/** Ảnh có type rỗng thì xét theo đuôi file. */
export function validateLeafletFile(f: File, { maxImageMb, maxDocumentMb }: FileLimits): string | null {
  if (isLeafletDocument(f)) {
    return f.size > maxDocumentMb * BYTES_PER_MIB ? `Vượt quá ${maxDocumentMb} MiB mỗi tài liệu` : null
  }
  const typeOk = f.type ? ALLOWED_TYPES.includes(f.type) : ALLOWED_EXT.test(f.name)
  if (!typeOk) return 'Định dạng không hỗ trợ (chỉ JPEG, PNG, WebP, HEIC, PDF, DOCX)'
  return f.size > maxImageMb * BYTES_PER_MIB ? `Vượt quá ${maxImageMb} MiB mỗi ảnh` : null
}

/** Mỗi lần tải: nhiều ảnh, hoặc 1 PDF, hoặc 1 DOCX - không trộn. Số trang PDF chỉ BE kiểm. */
export function validateLeafletFiles(files: File[], limits: LeafletUploadLimits): { general: string | null; errors: LeafletFileError[] } {
  const errors: LeafletFileError[] = []
  for (const file of files) {
    const reason = validateLeafletFile(file, limits)
    if (reason) errors.push({ file, reason })
  }
  let general: string | null = null
  if (files.length === 0) general = 'Chọn ít nhất 1 file'
  else if (files.length > 1 && files.some(isLeafletDocument)) {
    general = 'Mỗi lần chỉ gửi nhiều ảnh, hoặc 1 file PDF, hoặc 1 file DOCX'
  } else if (files.length > limits.maxImages) general = `Tối đa ${limits.maxImages} ảnh mỗi lần (đang chọn ${files.length})`
  return { general, errors }
}
