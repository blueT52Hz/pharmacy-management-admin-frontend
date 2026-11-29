import type { TourStep } from './guided-tour-types'

export function tourTargetSelector(key: string): string {
  return `[data-tour="${key}"]`
}

/** Bước mở đầu căn giữa gắn vào 'body' (không có phần tử riêng). */
function isBodyStep(step: TourStep): boolean {
  return step.placement === 'center' && step.target === 'body'
}

/** Selector thực của bước: bước body dùng thẳng 'body', còn lại là [data-tour="..."]. */
export function stepSelector(step: TourStep): string {
  return isBodyStep(step) ? 'body' : tourTargetSelector(step.target)
}

/** Giữ bước có phần tử đang hiển thị (bỏ bước thiếu quyền, bảng rỗng, tab khác, max-md:hidden...). */
export function selectVisibleSteps(steps: TourStep[]): TourStep[] {
  return steps.filter((step) => {
    if (isBodyStep(step)) return true
    const el = document.querySelector(stepSelector(step))
    if (!el) return false
    if (el.getClientRects().length === 0 || getComputedStyle(el).visibility === 'hidden') return false
    // Phần tử kích thước 0 (vd cột lọc thu gọn w-0) không có gì để spotlight.
    const rect = el.getBoundingClientRect()
    return rect.width > 0 && rect.height > 0
  })
}
