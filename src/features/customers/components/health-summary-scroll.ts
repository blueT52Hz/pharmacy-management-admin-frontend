/** Id DOM ổn định của một hàng bệnh sử trong `HealthRecordList`, để thẻ tóm tắt cuộn tới. */
export const healthRecordDomId = (recordId: string) => `health-record-${recordId}`

const HIGHLIGHT_CLASSES = ['ring-2', 'ring-primary', 'bg-primary/10']
const HIGHLIGHT_MS = 1800

// Chỉ một hàng được nổi bật một lúc: bấm nguồn khác thì bỏ nổi bật hàng cũ và huỷ hẹn giờ cũ.
let activeEl: HTMLElement | null = null
let activeTimer: ReturnType<typeof setTimeout> | undefined

function clearHighlight() {
  if (activeTimer !== undefined) clearTimeout(activeTimer)
  activeTimer = undefined
  activeEl?.classList.remove(...HIGHLIGHT_CLASSES)
  activeEl = null
}

/**
 * Cuộn tới hàng bệnh sử `recordId` và làm nổi bật trong thời gian ngắn. Không có hàng (danh sách đang thu gọn,
 * hoặc bản không nằm trong danh sách) thì không làm gì. Trả `true` khi tìm thấy hàng.
 */
export function scrollToHealthRecord(recordId: string): boolean {
  const el = document.getElementById(healthRecordDomId(recordId))
  if (!el) return false
  clearHighlight()
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  el.classList.add(...HIGHLIGHT_CLASSES)
  activeEl = el
  activeTimer = setTimeout(clearHighlight, HIGHLIGHT_MS)
  return true
}
