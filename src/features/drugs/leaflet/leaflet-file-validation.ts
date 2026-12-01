import { BYTES_PER_MIB, type LeafletUploadLimits } from '@/api/contract'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
const ALLOWED_EXT = /\.(jpe?g|png|webp|heic|heif)$/i

/** Thuộc `accept` của input file. */
export const LEAFLET_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif'

/** HEIC/HEIF: trình duyệt không xem trước được (một số còn trả type rỗng) nên nhận theo đuôi file. */
export const isHeicFile = (f: File) => /\.(heic|heif)$/i.test(f.name) || /^image\/hei[cf]$/.test(f.type)

export type LeafletFileError = { file: File; reason: string }

/** Type rỗng thì xét theo đuôi file. */
export function validateLeafletFile(f: File, maxImageMb: number): string | null {
  const typeOk = f.type ? ALLOWED_TYPES.includes(f.type) : ALLOWED_EXT.test(f.name)
  if (!typeOk) return 'Định dạng không hỗ trợ (chỉ JPEG, PNG, WebP, HEIC)'
  if (f.size > maxImageMb * BYTES_PER_MIB) {
    return `Vượt quá ${maxImageMb} MiB mỗi ảnh`
  }
  return null
}

export function validateLeafletFiles(files: File[], { maxImages, maxImageMb }: LeafletUploadLimits): { general: string | null; errors: LeafletFileError[] } {
  const errors: LeafletFileError[] = []
  for (const file of files) {
    const reason = validateLeafletFile(file, maxImageMb)
    if (reason) errors.push({ file, reason })
  }
  let general: string | null = null
  if (files.length === 0) general = 'Chọn ít nhất 1 ảnh'
  else if (files.length > maxImages) general = `Tối đa ${maxImages} ảnh mỗi lần (đang chọn ${files.length})`
  return { general, errors }
}
