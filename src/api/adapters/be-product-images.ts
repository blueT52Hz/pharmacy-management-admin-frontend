import { z } from 'zod'
import { api, BASE_URL } from '@/api/client'

/**
 * Ảnh sản phẩm ở chế độ BE. BE lưu đường dẫn `/uploads/products/<uuid>.<ext>` (phục vụ tĩnh, không global
 * prefix); trình duyệt đi qua proxy `/api` → `src` là `${BASE_URL}/uploads/…`. Ảnh mới chọn trong form là data
 * URL → tải lên `POST /product-image` lúc lưu, nhận đường dẫn BE.
 */
const BE_UPLOAD_PREFIX = '/uploads/'
const isDataUrl = (s: string) => s.startsWith('data:')

/** Đường dẫn BE → `src` dùng được trong <img>. URL ngoài (http…) giữ nguyên. */
export const toImageSrc = (url: string): string => (url.startsWith(BE_UPLOAD_PREFIX) ? `${BASE_URL}${url}` : url)

/** `src` trong form → giá trị ghi vào `imageUrls` (bỏ tiền tố proxy). */
const toBeImageUrl = (src: string): string =>
  src.startsWith(`${BASE_URL}${BE_UPLOAD_PREFIX}`) ? src.slice(BASE_URL.length) : src

/** Tải các ảnh data URL lên BE (tuần tự, giữ thứ tự), trả danh sách `imageUrls` để gửi kèm POST/PATCH /product. */
export async function uploadPendingImages(images: string[]): Promise<string[]> {
  const out: string[] = []
  for (const src of images) {
    if (!isDataUrl(src)) {
      out.push(toBeImageUrl(src))
      continue
    }
    const res = z.object({ url: z.string() }).parse((await api.post('/product-image', { dataUrl: src })).data)
    out.push(res.url)
  }
  return out
}
