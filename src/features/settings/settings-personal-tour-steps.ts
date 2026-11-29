import type { PageTour } from '@/features/guided-tour'
import { settingsIntroSteps } from './settings-tour-shared-steps'

// Tour các trang Cài đặt cá nhân: Tài khoản, Giao diện, Hiển thị, Thông báo.
// Hai bước mở đầu (tiêu đề + menu trái) dùng chung, xem settings-tour-shared-steps.ts.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/settings/account'],
    title: 'Cài đặt - Tài khoản',
    steps: [
      ...settingsIntroSteps(
        'Tài khoản',
        'Trang này dùng để đổi mật khẩu và quản lý phiên đăng nhập của bạn.'
      ),
      {
        target: 'settings-account-password',
        title: 'Đổi mật khẩu',
        content:
          'Nhập Mật khẩu hiện tại, Mật khẩu mới (từ 8 đến 72 ký tự) và Xác nhận mật khẩu mới rồi bấm "Đổi mật khẩu". Đổi xong bạn sẽ phải đăng nhập lại.',
        placement: 'right',
      },
      {
        target: 'settings-account-logout-all',
        title: 'Đăng xuất khỏi mọi thiết bị',
        content:
          'Bấm nút để thu hồi toàn bộ phiên đăng nhập, kể cả thiết bị này. Hệ thống sẽ hỏi xác nhận trước khi đăng xuất.',
        placement: 'top',
      },
    ],
  },
  {
    routeIds: ['/_authenticated/settings/appearance'],
    title: 'Cài đặt - Giao diện',
    steps: [
      ...settingsIntroSteps(
        'Giao diện',
        'Trang này dùng để tuỳ chỉnh phông chữ và giao diện sáng hoặc tối của trang quản lý.'
      ),
      {
        target: 'settings-appearance-font',
        title: 'Phông chữ',
        content: 'Chọn phông chữ dùng trong trang quản lý từ danh sách thả xuống.',
        placement: 'right',
      },
      {
        target: 'settings-appearance-theme',
        title: 'Giao diện Sáng hoặc Tối',
        content: 'Chọn một trong hai ô xem trước "Sáng" hoặc "Tối" cho trang quản lý.',
        placement: 'right',
      },
      {
        target: 'settings-appearance-submit',
        title: 'Cập nhật tuỳ chọn',
        content: 'Bấm nút này để áp dụng phông chữ và giao diện bạn vừa chọn.',
        placement: 'top',
      },
    ],
  },
  {
    routeIds: ['/_authenticated/settings/display'],
    title: 'Cài đặt - Hiển thị',
    steps: [
      ...settingsIntroSteps(
        'Hiển thị',
        'Trang này dùng để bật hoặc tắt các mục hiển thị trong ứng dụng.'
      ),
      {
        target: 'settings-display-sidebar-items',
        title: 'Thanh bên',
        content:
          'Đánh dấu các mục muốn hiển thị trên thanh bên, cần chọn ít nhất một mục.',
        placement: 'right',
      },
      {
        target: 'settings-display-submit',
        title: 'Cập nhật hiển thị',
        content:
          'Bấm nút này để gửi lựa chọn. Hiện tại hệ thống chỉ hiện lại nội dung bạn đã chọn, chưa lưu vào dữ liệu.',
        placement: 'top',
      },
    ],
  },
  {
    routeIds: ['/_authenticated/settings/notifications'],
    title: 'Cài đặt - Thông báo',
    steps: [
      ...settingsIntroSteps(
        'Thông báo',
        'Trang này dùng để cấu hình cách bạn nhận thông báo.'
      ),
      {
        target: 'settings-notifications-type',
        title: 'Thông báo cho tôi về',
        content:
          'Chọn một trong ba mức: "Tất cả tin nhắn mới", "Tin nhắn trực tiếp và lượt nhắc tên" hoặc "Không có gì".',
        placement: 'right',
      },
      {
        target: 'settings-notifications-email',
        title: 'Thông báo qua email',
        content:
          'Gạt công tắc cho từng loại email muốn nhận. Công tắc "Email bảo mật" bị khoá nên không tắt được.',
        placement: 'top',
      },
      {
        target: 'settings-notifications-submit',
        title: 'Cập nhật thông báo',
        content:
          'Bấm nút này để gửi lựa chọn. Hiện tại hệ thống chỉ hiện lại nội dung bạn đã chọn, chưa lưu vào dữ liệu.',
        placement: 'top',
      },
    ],
  },
]
