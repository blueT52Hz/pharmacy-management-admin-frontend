import type { PageTour } from '@/features/guided-tour'

// Tour trang Kết nối CSDL Dược, xếp theo thứ tự nhìn từ trên xuống. Các khối chỉ hiện theo điều kiện
// (banner chế độ, cảnh báo chưa liên kết thuốc, dòng tài khoản chuỗi) tự bị bỏ khi không hiển thị.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/dqg-connections/'],
    title: 'Kết nối CSDL Dược',
    steps: [
      {
        target: 'dqg-connections-header',
        title: 'Kết nối CSDL Dược',
        content:
          'Trang này dùng để kết nối từng chi nhánh với tài khoản trên Cơ sở dữ liệu về dược, để chứng từ được liên thông theo quy định của Bộ Y tế. Bấm "Xem hướng dẫn" ở dòng mô tả nếu cần đọc cách lấy tài khoản.',
      },
      {
        target: 'dqg-mode-banner',
        title: 'Chế độ liên thông',
        content:
          'Dải thông báo này cho biết hệ thống đang chạy môi trường mô phỏng hay liên thông đang tắt, nên hãy đọc trước khi thao tác. Khi chạy ở chế độ kết nối thật, dải này không hiện.',
      },
      {
        target: 'dqg-connections-mapping-banner',
        title: 'Cảnh báo chưa liên kết thuốc',
        content:
          'Khi đã có chi nhánh kết nối mà còn thuốc chưa ghép mã quốc gia, dải màu vàng này báo số thuốc còn thiếu. Chứng từ chứa các thuốc đó chưa gửi được, bấm "Liên kết thuốc" để sang trang Ghép mã thuốc.',
      },
      {
        target: 'dqg-connections-chain-account',
        title: 'Tài khoản chuỗi',
        content:
          'Dòng này cho biết tài khoản chuỗi đang dùng chung cho các chi nhánh kiểu chuỗi nhà thuốc, chỉ hiện với tài khoản xem được toàn chuỗi. Khi chưa có tài khoản hoặc đăng nhập lỗi, dòng chuyển thành cảnh báo. Đổi tài khoản ở Cài đặt → Liên thông CSDL Dược, bấm "Quản lý trong Cài đặt" để sang đó.',
      },
      {
        target: 'dqg-connections-status-tabs',
        title: 'Lọc chi nhánh theo trạng thái',
        content:
          'Chọn Tất cả hoặc một trạng thái như "Chưa kết nối", "Chưa liên kết thuốc", "Đồng bộ lỗi", "Đã kết nối" để lọc bảng bên dưới, số trong ngoặc là số chi nhánh. Việc kết nối, sửa thiết lập và huỷ kết nối ở cột Thao tác chỉ dành cho Quản trị toàn hệ thống: hộp kết nối chỉ cần nhập Số GCN và mã chi nhánh trên CSDL Dược, tài khoản đăng nhập lấy từ Cài đặt.',
      },
    ],
  },
]
