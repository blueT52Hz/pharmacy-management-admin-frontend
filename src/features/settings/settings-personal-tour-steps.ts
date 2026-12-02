import type { PageTour } from '@/features/guided-tour'
import { settingsIntroSteps } from './settings-tour-shared-steps'

// Tour các trang Cài đặt cá nhân: Tài khoản, Giao diện.
// Các bước mở đầu (tiêu đề, menu trái, nút "Chỉnh sửa") dùng chung, xem settings-tour-shared-steps.ts.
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
          'Bấm "Chỉnh sửa", nhập Mật khẩu hiện tại, Mật khẩu mới (từ 8 đến 72 ký tự) và Xác nhận mật khẩu mới rồi bấm "Lưu". Đổi xong bạn sẽ phải đăng nhập lại.',
        placement: 'right',
      },
      {
        target: 'settings-account-sessions',
        title: 'Thiết bị đang đăng nhập',
        content:
          'Danh sách thiết bị đang đăng nhập tài khoản của bạn (tối đa 5; đăng nhập thiết bị thứ 6 sẽ đăng xuất mọi thiết bị cũ). Bấm "Đăng xuất" ở một dòng để đăng xuất riêng thiết bị đó.',
        placement: 'top',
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
    ],
  },
]
