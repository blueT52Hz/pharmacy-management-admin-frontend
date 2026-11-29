import type { PageTour } from '@/features/guided-tour'

// Tour trang Điều chuyển, xếp theo thứ tự nhìn từ trên xuống. Nhãn giao diện trích đúng như trong code.
// Nút tạo phiếu chỉ hiện với tài khoản được tạo phiếu từ chi nhánh đang chọn; thiếu thì bước tự bị bỏ.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/stock-transfers/'],
    title: 'Điều chuyển',
    steps: [
      {
        target: 'stock-transfers-header',
        title: 'Điều chuyển',
        content: 'Trang này dùng để chuyển hàng giữa các chi nhánh. Bên gửi bấm Gửi hàng, bên nhận xác nhận số thực nhận.',
      },
      {
        target: 'stock-transfers-create',
        title: 'Tạo phiếu điều chuyển',
        content:
          'Bấm "Tạo phiếu điều chuyển" để mở biểu mẫu lập phiếu chuyển hàng từ chi nhánh đang chọn. Nút này chỉ hiện với tài khoản được phép tạo phiếu.',
        placement: 'bottom',
      },
      {
        target: 'stock-transfers-tabs',
        title: 'Chuyển đi và Chuyển đến',
        content:
          'Tab "Chuyển đi" là các phiếu chi nhánh bạn gửi đi, tab "Chuyển đến" là các phiếu chi nhánh khác gửi cho bạn. Hai tab có luồng thao tác khác nhau.',
        placement: 'bottom',
      },
      {
        target: 'table-search',
        title: 'Ô tìm kiếm',
        content: 'Gõ mã phiếu hoặc tên chi nhánh để lọc danh sách phiếu của tab đang mở.',
        placement: 'bottom',
      },
      {
        target: 'stock-transfers-table',
        title: 'Bảng phiếu điều chuyển',
        content:
          'Mỗi dòng là một phiếu với mã, ngày tạo, chi nhánh gửi hoặc nhận, số dòng, tổng số lượng và trạng thái. Nút ba chấm cuối dòng mở các thao tác như Xem, Sửa, Gửi hàng, Nhận hàng, Huỷ phiếu; mục nào hiện còn tuỳ trạng thái phiếu và quyền của bạn.',
        placement: 'top',
      },
      {
        target: 'table-pagination',
        title: 'Phân trang',
        content: 'Chọn "Số dòng mỗi trang" và chuyển trang ở đây khi danh sách dài.',
        placement: 'top',
      },
    ],
  },
]
