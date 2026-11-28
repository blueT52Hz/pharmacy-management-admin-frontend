import { LEAFLET_MAX_IMAGE_BYTES, LEAFLET_MAX_IMAGES } from '@/api/contract'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
const ALLOWED_EXT = /\.(jpe?g|png|webp|heic|heif)$/i

/** Thuộc `accept` của input file. */
export const LEAFLET_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif'

/** HEIC/HEIF: trình duyệt không xem trước được (một số còn trả type rỗng) nên nhận theo đuôi file. */
export const isHeicFile = (f: File) => /\.(heic|heif)$/i.test(f.name) || /^image\/hei[cf]$/.test(f.type)

export type LeafletFileError = { file: File; reason: string }

/** Lỗi của từng file: sai định dạng hoặc quá 5 MB. Type rỗng thì xét theo đuôi file. */
export function validateLeafletFile(f: File): string | null {
  const typeOk = f.type ? ALLOWED_TYPES.includes(f.type) : ALLOWED_EXT.test(f.name)
  if (!typeOk) return 'Định dạng không hỗ trợ (chỉ JPEG, PNG, WebP, HEIC)'
  if (f.size > LEAFLET_MAX_IMAGE_BYTES) {
    return `Vượt quá ${LEAFLET_MAX_IMAGE_BYTES / 1024 / 1024} MB (${(f.size / 1024 / 1024).toFixed(1)} MB)`
  }
  return null
}

/** Kiểm cả danh sách: lỗi chung (0 hoặc quá 20 file) và lỗi theo từng file. */
export function validateLeafletFiles(files: File[]): { general: string | null; errors: LeafletFileError[] } {
  const errors: LeafletFileError[] = []
  for (const file of files) {
    const reason = validateLeafletFile(file)
    if (reason) errors.push({ file, reason })
  }
  let general: string | null = null
  if (files.length === 0) general = 'Chọn ít nhất 1 ảnh'
  else if (files.length > LEAFLET_MAX_IMAGES) general = `Tối đa ${LEAFLET_MAX_IMAGES} ảnh mỗi lần (đang chọn ${files.length})`
  return { general, errors }
}
