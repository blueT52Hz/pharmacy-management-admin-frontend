import type { TourStep } from '@/features/guided-tour'

// Các bước mở đầu dùng chung cho 6 tour của Cài đặt (tiêu đề phần nội dung, menu trái, nút "Chỉnh sửa").
// Trang không có nút "Chỉnh sửa" (Hồ sơ) thì tour tự bỏ bước đó.
// Không đặt tên *-tour-steps.ts để registry không coi đây là một tour riêng.
export const settingsIntroSteps = (title: string, content: string): TourStep[] => [
  { target: 'settings-section-title', title, content },
  {
    target: 'settings-nav',
    title: 'Menu Cài đặt',
    content:
      'Chọn một mục ở menu bên trái để chuyển giữa Hồ sơ, Hàng hóa, Mua hàng, Khách hàng, OCR, Liên thông CSDL Dược, Tài khoản và Giao diện. Chấm cam là mục chưa lưu vào cơ sở dữ liệu. Trên màn hình nhỏ, menu này là ô chọn thả xuống.',
    placement: 'right',
  },
  {
    target: 'settings-edit-button',
    title: 'Chỉnh sửa',
    content:
      'Bấm "Chỉnh sửa" để mở khoá các ô. "Lưu" ghi lại, "Hủy" bỏ thay đổi. "Lưu" chỉ bấm được khi bạn đã đổi gì đó.',
    placement: 'left',
  },
]
