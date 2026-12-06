import { unzipSync } from 'fflate'
import type { ImportEntry } from './plan-leaflet-import'

/** Đọc danh sách entry (tên + dung lượng, lấy lớn hơn giữa nén và gốc) của ZIP mà KHÔNG giải nén nội dung (bộ lọc luôn trả false). */
export function listZipEntries(data: Uint8Array): ImportEntry[] {
  const entries: ImportEntry[] = []
  unzipSync(data, {
    filter: (info) => {
      entries.push({ name: info.name, size: Math.max(info.size, info.originalSize) })
      return false
    },
  })
  return entries
}

/** Đọc file ZIP người dùng chọn; ném lỗi nếu ZIP hỏng. */
export async function readZipEntries(file: File): Promise<ImportEntry[]> {
  return listZipEntries(new Uint8Array(await file.arrayBuffer()))
}
