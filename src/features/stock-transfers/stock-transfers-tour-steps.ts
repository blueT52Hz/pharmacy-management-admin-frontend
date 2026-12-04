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
          'Bấm "Tạo phiếu điều chuyển" để mở trang lập phiếu chuyển hàng từ chi nhánh đang chọn. Nút này chỉ hiện với tài khoản được phép tạo phiếu.',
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
  {
    routeIds: ['/_authenticated/stock-transfers/new', '/_authenticated/stock-transfers/$id'],
    title: 'Lập phiếu điều chuyển',
    steps: [
      {
        target: 'stock-transfers-editor-header',
        title: 'Thêm hàng cần chuyển',
        content:
          'Nút mũi tên quay về danh sách phiếu. Gõ mã, tên, barcode hoặc số đăng ký vào ô "Tìm hàng hóa theo mã, tên, barcode, số đăng ký (F3)" hoặc nhập từ file Excel (có "Tải file mẫu": Mã hàng, Số lượng, Số lô tuỳ chọn) để thêm nhiều hàng một lần. Lô trống thì hệ thống tự lấy lô hết hạn trước.',
        placement: 'bottom',
      },
      {
        target: 'stock-transfers-editor-lines',
        title: 'Bảng hàng chuyển',
        content:
          'Mỗi dòng là một lô: Hàng, Lô, HSD, Tồn lô và SL chuyển. Hệ thống tự chọn lô theo hạn dùng tăng dần và tự tách thêm dòng lô khi vượt tồn một lô; bạn vẫn đổi lô ở cột Lô. Số lượng vượt tồn hoặc lô không còn khả dụng báo đỏ.',
        placement: 'top',
      },
      {
        target: 'stock-transfers-editor-panel',
        title: 'Thông tin phiếu',
        content: 'Chi nhánh gửi là chi nhánh đang chọn; chọn Chi nhánh nhận và nhập Lý do chuyển (bắt buộc).',
        placement: 'left',
      },
      {
        target: 'stock-transfers-editor-summary',
        title: 'Tổng kết phiếu',
        content: 'Xem lại Số mặt hàng, Số dòng (lô) và Tổng SL chuyển trước khi lưu.',
        placement: 'left',
      },
      {
        target: 'stock-transfers-editor-actions',
        title: 'Tạo phiếu',
        content:
          'Bấm "Tạo phiếu" để lưu phiếu ở trạng thái chờ gửi hàng, rồi có thể Gửi hàng luôn. Nếu còn thiếu thông tin, dòng vàng bên dưới nêu lý do.',
        placement: 'left',
      },
    ],
  },
]
