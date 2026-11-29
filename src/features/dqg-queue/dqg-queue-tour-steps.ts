import type { PageTour } from '@/features/guided-tour'

// Tour trang Nhật ký liên thông, xếp theo thứ tự nhìn từ trên xuống. Banner chế độ chỉ hiện ở chế độ mô phỏng hoặc đã tắt.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/dqg-queue/'],
    title: 'Nhật ký liên thông',
    steps: [
      {
        target: 'dqg-queue-header',
        title: 'Nhật ký liên thông',
        content:
          'Trang này dùng để theo dõi hàng đợi chứng từ gửi lên CSDL Dược Quốc gia. Một chứng từ chỉ nên gửi một lần: nghi ngờ thì tra trạng thái, đừng gửi lại.',
      },
      {
        target: 'dqg-mode-banner',
        title: 'Chế độ liên thông',
        content:
          'Dải thông báo này cho biết hệ thống đang chạy môi trường mô phỏng hay liên thông đang tắt. Khi chạy ở chế độ kết nối thật, dải này không hiện.',
      },
      {
        target: 'dqg-queue-filters',
        title: 'Bộ lọc',
        content:
          'Lọc bản ghi theo trạng thái, loại chứng từ và chi nhánh, bấm "Bỏ lọc" để xoá điều kiện. Bảng bên dưới liệt kê từng chứng từ cùng mã giao dịch và số lần tra.',
      },
      {
        target: 'table-pagination',
        title: 'Phân trang',
        content:
          'Chuyển trang để xem các bản ghi cũ hơn, bản ghi mới nhất nằm ở đầu bảng. Ở mỗi dòng, "Xem chi tiết" mở dòng thời gian và thông điệp lỗi từ DQG. "Tra trạng thái", "Gửi" và "Gửi lại" tuỳ trạng thái và chỉ hiện với tài khoản có quyền ghi liên thông.',
        placement: 'top',
      },
    ],
  },
]
