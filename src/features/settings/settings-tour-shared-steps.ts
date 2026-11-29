import type { TourStep } from '@/features/guided-tour'

// Hai bước mở đầu dùng chung cho 8 trang con của Cài đặt (tiêu đề phần nội dung và menu trái).
// Không đặt tên *-tour-steps.ts để registry không coi đây là một tour riêng.
export const settingsIntroSteps = (title: string, content: string): TourStep[] => [
  { target: 'settings-section-title', title, content },
  {
    target: 'settings-nav',
    title: 'Menu Cài đặt',
    content:
      'Chọn một mục ở menu bên trái để chuyển giữa Hồ sơ, Hàng hóa, Mua hàng, Khách hàng, Tài khoản, Giao diện, Thông báo và Hiển thị. Trên màn hình nhỏ, menu này là ô chọn thả xuống.',
    placement: 'right',
  },
]
