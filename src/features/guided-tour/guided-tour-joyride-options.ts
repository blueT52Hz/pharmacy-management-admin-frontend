import type { Locale, Options, Step, Styles } from 'react-joyride'
import type { TourStep } from './guided-tour-types'
import { stepSelector } from './guided-tour-visible-steps'

export const joyrideLocale: Locale = {
  back: 'Quay lại',
  next: 'Tiếp',
  // Placeholder {current}/{total} do joyride thay (showProgress bật nên nút chính dùng key này).
  nextWithProgress: 'Tiếp ({current}/{total})',
  skip: 'Bỏ qua',
  last: 'Xong',
  close: 'Đóng',
}

// Dùng CSS variable của shadcn để tooltip đọc được ở cả theme sáng và tối.
export const joyrideOptions: Partial<Options> = {
  showProgress: true,
  // v3: nút "Bỏ qua" chỉ hiện khi 'skip' có trong buttons (mặc định không có).
  buttons: ['back', 'close', 'skip', 'primary'],
  // Đóng bằng Esc và bấm overlay (action 'close' -> provider dừng tour).
  dismissKeyAction: 'close',
  overlayClickAction: 'close',
  // Bỏ beacon, mở thẳng tooltip.
  skipBeacon: true,
  // Bước đã được lọc trước khi chạy, không chờ khi target biến mất giữa chừng.
  targetWaitTimeout: 0,
  // Cao hơn Header (z-50), dialog và màn POS toàn trang.
  zIndex: 10000,
  primaryColor: 'var(--primary)',
  backgroundColor: 'var(--popover)',
  textColor: 'var(--popover-foreground)',
  arrowColor: 'var(--popover)',
}

// Font kế thừa của app.
export const joyrideStyles: Partial<Styles> = {
  tooltip: { fontFamily: 'inherit' },
}

export function toJoyrideSteps(steps: TourStep[]): Step[] {
  return steps.map((s) => ({
    target: stepSelector(s),
    title: s.title,
    content: s.content,
    placement: s.placement ?? 'bottom',
  }))
}
