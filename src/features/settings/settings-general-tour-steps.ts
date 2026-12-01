import type { PageTour } from '@/features/guided-tour'
import { settingsIntroSteps } from './settings-tour-shared-steps'

// Tour các trang Cài đặt về dữ liệu cửa hàng: Hồ sơ, Hàng hóa, Mua hàng, Khách hàng.
// Các bước mở đầu (tiêu đề, menu trái, nút "Chỉnh sửa") dùng chung, xem settings-tour-shared-steps.ts.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/settings/'],
    title: 'Cài đặt - Hồ sơ',
    steps: [
      ...settingsIntroSteps(
        'Hồ sơ',
        'Trang này dùng để xem thông tin tài khoản đang đăng nhập. Đây là trang chỉ xem, không có nút lưu.'
      ),
      {
        target: 'settings-profile-info',
        title: 'Thông tin tài khoản',
        content:
          'Gồm Họ tên, Tên đăng nhập và Email lấy từ phiên đăng nhập hiện tại. Muốn đổi mật khẩu, chuyển sang mục "Tài khoản" ở menu trái.',
      },
    ],
  },
  {
    routeIds: ['/_authenticated/settings/products'],
    title: 'Cài đặt - Hàng hóa',
    steps: [
      ...settingsIntroSteps(
        'Hàng hóa',
        'Trang này dùng để thiết lập cách quản lý hàng hóa và tồn kho của cửa hàng.'
      ),
      {
        target: 'settings-products-track-lots',
        title: 'Quản lý tồn kho theo Lô, hạn sử dụng',
        content:
          'Bấm "Chỉnh sửa", gạt công tắc để bật hoặc tắt việc theo dõi lô và hạn sử dụng, rồi bấm "Lưu". Thuốc luôn quản lý theo lô. Tài khoản không có quyền sửa hàng chỉ xem được thiết lập này.',
        placement: 'bottom',
      },
    ],
  },
  {
    routeIds: ['/_authenticated/settings/purchase'],
    title: 'Cài đặt - Mua hàng',
    steps: [
      ...settingsIntroSteps(
        'Mua hàng',
        'Trang này dùng để thiết lập nhập hàng và chi phí nhập hàng.'
      ),
      {
        target: 'settings-purchase-expense-toggle',
        title: 'Quản lý chi phí nhập hàng',
        content:
          'Bấm "Chỉnh sửa", gạt công tắc rồi bấm "Lưu" để theo dõi các chi phí phát sinh khi nhập hàng như phí dịch vụ, phí lưu kho. Chỉ khi đã lưu trạng thái bật, phần danh mục chi phí bên dưới mới hiện ra.',
        placement: 'bottom',
      },
      {
        target: 'settings-purchase-expense-add',
        title: 'Tạo chi phí nhập hàng',
        content:
          'Bấm nút này để mở hộp nhập một loại chi phí mới. Nút chỉ hiện khi đang sửa, đã bật quản lý chi phí và tài khoản có quyền sửa.',
        placement: 'left',
      },
      {
        target: 'settings-purchase-expense-table',
        title: 'Danh mục chi phí nhập hàng',
        content:
          'Bảng liệt kê mã, tên, giá trị, hình thức, tự động áp dụng và trạng thái của từng chi phí. Khi đang sửa, tài khoản có quyền còn thấy các nút "Sửa", "Ngừng" hoặc "Kích hoạt" và "Xoá" ở cuối mỗi dòng. Các thao tác này lưu ngay, nút "Hủy" không hoàn tác.',
        placement: 'top',
      },
    ],
  },
  {
    routeIds: ['/_authenticated/settings/customers'],
    title: 'Cài đặt - Khách hàng',
    steps: [
      ...settingsIntroSteps(
        'Khách hàng',
        'Trang này dùng để thiết lập cách quản lý thông tin khách hàng.'
      ),
      {
        target: 'settings-customers-by-branch',
        title: 'Quản lý khách hàng theo chi nhánh',
        content:
          'Bật để mỗi khách hàng thuộc chi nhánh đã tạo ra họ, bán hàng chỉ tìm được khách của chi nhánh đang làm việc. Khi bấm "Lưu" mà mục này đã đổi, hệ thống hỏi xác nhận.',
        placement: 'bottom',
      },
      {
        target: 'settings-customers-required-fields',
        title: 'Thông tin bắt buộc',
        content:
          'Chọn trường nào bắt buộc khi nhập khách hàng, riêng Tên khách hàng luôn bắt buộc. Bấm "Chỉnh sửa", chọn xong rồi bấm "Lưu"; khách cũ còn thiếu thông tin vẫn bán hàng bình thường. Tài khoản không có quyền sửa khách hàng chỉ xem được.',
        placement: 'top',
      },
    ],
  },
]
