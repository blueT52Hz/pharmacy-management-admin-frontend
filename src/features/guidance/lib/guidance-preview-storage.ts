import { publicGuidanceViewSchema, type PublicGuidanceView } from '@/api/contract'

const KEY = 'guidance-preview'

/** Mở trang demo ở tab mới. Bản nháp chưa lưu nên chuyển qua localStorage, không qua BE. */
export function openGuidancePreview(view: PublicGuidanceView) {
  localStorage.setItem(KEY, JSON.stringify(view))
  // Đặt tên cửa sổ để bấm lại thì tải lại đúng tab demo cũ, không mở thêm tab.
  window.open('/guidance-preview', 'guidance-preview')
}

export function readGuidancePreview(): PublicGuidanceView | null {
  try {
    const parsed = publicGuidanceViewSchema.safeParse(JSON.parse(localStorage.getItem(KEY) ?? 'null'))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}
