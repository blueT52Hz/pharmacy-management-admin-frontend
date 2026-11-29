import type { PageTour } from '@/features/guided-tour'

// Tour trang Sự kiện bảo mật, xếp theo thứ tự nhìn từ trên xuống. Trang chỉ dành cho tài khoản có quyền
// xem sự kiện bảo mật. Bước "Tải thêm" chỉ hiện khi bảng đã có dữ liệu. Nhãn giao diện trích đúng như trong code.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/security-events/'],
    title: 'Sự kiện bảo mật',
    steps: [
      {
        target: 'security-events-header',
        title: 'Sự kiện bảo mật',
        content:
          'Trang này dùng để theo dõi đăng nhập, đổi mật khẩu, thu hồi phiên và các dấu hiệu dò mật khẩu. Chỉ tài khoản có quyền xem sự kiện bảo mật mới vào được.',
      },
      {
        target: 'security-events-scope-note',
        title: 'Phạm vi sự kiện',
        content:
          'Chỉ ghi sự kiện của nhân viên, không có khách hàng. Quản trị viên không thấy sự kiện của tài khoản quản trị toàn hệ thống.',
      },
      {
        target: 'security-events-type-filter',
        title: 'Lọc theo loại sự kiện',
        content:
          'Chọn một hoặc nhiều loại sự kiện để chỉ xem những sự kiện đó. Để trống là xem "Mọi loại sự kiện".',
        placement: 'bottom',
      },
      {
        target: 'security-events-outcome-filter',
        title: 'Lọc theo kết quả',
        content:
          'Chọn Thành công, Thất bại hoặc Bị chặn để xem riêng từng kết quả, hoặc "Mọi kết quả" để xem tất cả.',
        placement: 'bottom',
      },
      {
        target: 'security-events-ip-filter',
        title: 'Lọc theo địa chỉ IP',
        content:
          'Nhập đúng địa chỉ IP rồi bấm Enter hoặc rời ô để lọc. Ô này khớp đúng từng ký tự, không tìm gần đúng.',
        placement: 'bottom',
      },
      {
        target: 'security-events-date-range',
        title: 'Khoảng ngày',
        content:
          'Chọn ngày bắt đầu ở ô "Từ", ngày kết thúc ở ô "Đến" ngay bên cạnh. Khoảng ngày tối đa 90 ngày, nếu sai thì bộ lọc ngày bị bỏ qua và có dòng báo bên dưới.',
        placement: 'bottom',
      },
      {
        target: 'security-events-refresh',
        title: 'Làm mới',
        content:
          'Danh sách không tự tải lại khi bạn quay về tab. Bấm "Làm mới" để lấy lại trang đầu theo bộ lọc hiện tại; "Bỏ lọc" bên cạnh xoá mọi điều kiện.',
        placement: 'bottom',
      },
      {
        target: 'security-events-table',
        title: 'Bảng sự kiện',
        content:
          'Mỗi dòng cho biết thời điểm, sự kiện kèm huy hiệu mức độ nếu đáng chú ý, kết quả, nhân viên, địa chỉ IP và chi tiết kèm theo.',
        placement: 'top',
      },
      {
        target: 'security-events-load-more',
        title: 'Tải thêm',
        content:
          'Dưới bảng ghi số sự kiện đã hiện. Bấm "Tải thêm" để lấy tiếp các dòng cũ hơn cho đến khi hiện "Đã hết".',
        placement: 'top',
      },
    ],
  },
]
