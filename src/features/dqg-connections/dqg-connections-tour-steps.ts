import type { PageTour } from '@/features/guided-tour'

// Tour trang Kết nối CSDL Dược, xếp theo thứ tự nhìn từ trên xuống. Các khối chỉ hiện theo điều kiện
// (banner chế độ, cảnh báo chưa liên kết thuốc, thẻ tài khoản chuỗi) tự bị bỏ khi không hiển thị.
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
        title: 'Tài khoản cơ sở chính',
        content:
          'Thẻ này chỉ hiện khi đã có tài khoản chuỗi, dùng chung cho các chi nhánh kiểu chuỗi nhà thuốc. Nút "Đổi mật khẩu" chỉ hiện với tài khoản có quyền kết nối và phạm vi tất cả chi nhánh.',
      },
      {
        target: 'dqg-connections-status-tabs',
        title: 'Lọc chi nhánh theo trạng thái',
        content:
          'Chọn Tất cả hoặc một trạng thái như "Chưa kết nối", "Chưa liên kết thuốc", "Đồng bộ lỗi", "Đã kết nối" để lọc bảng bên dưới, số trong ngoặc là số chi nhánh. Với chi nhánh chưa kết nối, bấm "Kết nối" ở cột Thao tác để mở hộp nhập loại kết nối và tài khoản. Chi nhánh đã kết nối có "Sửa thiết lập" và "Huỷ kết nối", các nút này chỉ hiện với tài khoản có quyền kết nối.',
      },
    ],
  },
]
