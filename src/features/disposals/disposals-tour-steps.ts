import type { PageTour } from '@/features/guided-tour'

// Tour trang Xuất huỷ: danh sách phiếu và màn lập phiếu (tạo mới / mở phiếu tạm). Nhãn trích đúng như trong code.
// Bước gắn với nút/cột theo quyền hoặc khối tự ẩn (cột lọc thu gọn, bảng khi chưa có hàng) sẽ tự bị bỏ khi phần tử không hiển thị.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/disposals/'],
    title: 'Xuất huỷ',
    steps: [
      {
        target: 'disposals-header',
        title: 'Xuất huỷ',
        content:
          'Trang này dùng để lập và theo dõi các phiếu huỷ thuốc hết hạn, hư hỏng hoặc bị thu hồi. Chỉ khi phiếu được hoàn thành thì tồn kho mới bị trừ theo lô.',
      },
      {
        target: 'disposals-filters',
        title: 'Cột Bộ lọc',
        content:
          'Lọc phiếu theo Thời gian, Trạng thái (Phiếu tạm, Hoàn thành, Đã huỷ), Người tạo và Người xuất huỷ. Bấm "Bỏ lọc" để xoá điều kiện, hoặc nút ở mép cột để thu gọn.',
        placement: 'right',
      },
      {
        target: 'disposals-search',
        title: 'Ô tìm kiếm',
        content:
          'Gõ mã phiếu vào ô "Theo mã xuất huỷ", danh sách tự lọc sau khi bạn ngừng gõ. Nút mũi tên ở đầu bên phải ô mở "Tìm kiếm nâng cao" để tìm theo mã hoặc tên hàng và theo lô, hạn sử dụng.',
        placement: 'bottom',
      },
      {
        target: 'disposals-add',
        title: 'Tạo phiếu xuất huỷ',
        content: 'Bấm "Xuất huỷ" để mở màn lập phiếu mới. Nút này chỉ hiện với tài khoản có quyền tạo phiếu.',
        placement: 'bottom',
      },
      {
        target: 'disposals-export',
        title: 'Xuất file',
        content:
          'Chọn "File tổng quan" hoặc "File chi tiết" để tải danh sách về máy. Nếu bạn tick chọn một số phiếu, chỉ các phiếu đó được xuất. Nút này chỉ hiện với tài khoản được xem giá nhập.',
        placement: 'bottom',
      },
      {
        target: 'table-view-options',
        title: 'Chọn cột hiển thị',
        content: 'Bấm "Hiển thị" để bật hoặc tắt các cột trong bảng. Trình duyệt sẽ nhớ lựa chọn của bạn cho lần sau.',
        placement: 'bottom',
      },
      {
        target: 'disposals-table',
        title: 'Bảng phiếu xuất huỷ',
        content:
          'Mỗi dòng là một phiếu. Bấm vào dòng để mở chi tiết ngay bên dưới, kèm danh sách lô bị huỷ và các nút Huỷ, Sao chép, Xuất file, "Mở phiếu".',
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
    routeIds: ['/_authenticated/disposals/new', '/_authenticated/disposals/$id'],
    title: 'Lập phiếu xuất huỷ',
    steps: [
      {
        target: 'disposals-editor-header',
        title: 'Thêm hàng cần huỷ',
        content:
          'Nút mũi tên quay về danh sách phiếu. Gõ mã hoặc tên vào ô "Tìm hàng hóa theo mã hoặc tên (F3)" hoặc dùng "Nhập từ Excel" (có "Tải file mẫu") để thêm nhiều hàng một lần; phiếu trống thì danh sách hàng hiện sẵn bên dưới, còn khi phiếu đã có hàng thì nút "Chọn từ danh sách" mới hiện để mở lại. Các nút này chỉ hiện khi phiếu còn sửa được.',
        placement: 'bottom',
      },
      {
        target: 'disposals-editor-lines',
        title: 'Bảng hàng huỷ',
        content:
          'Nhập "SL huỷ" cho từng hàng, với hàng có nhiều lô hệ thống tự rải theo hạn sử dụng tăng dần, bấm tên hàng để mở từng lô và sửa riêng. Số lượng vượt tồn của lô sẽ báo đỏ. Cột Giá vốn và Giá trị huỷ cho biết thiệt hại của phiếu.',
        placement: 'top',
      },
      {
        target: 'disposals-editor-panel',
        title: 'Thông tin phiếu',
        content:
          'Chọn Người xuất huỷ và Thời gian, ngày chứng từ chỉ được lùi tối đa 7 ngày và không ở tương lai. Để trống Mã phiếu thì hệ thống tự sinh. Nếu cửa hàng yêu cầu, ô Lý do là bắt buộc, ngoài ra có thể ghi chú thêm.',
        placement: 'left',
      },
      {
        target: 'disposals-editor-summary',
        title: 'Tổng kết phiếu',
        content:
          'Xem lại Số mặt hàng, Tổng SL huỷ và Tổng giá trị huỷ trước khi hoàn thành. Giá trị này có thể chỉ là tạm tính cho đến khi phiếu được xác nhận.',
        placement: 'left',
      },
      {
        target: 'disposals-editor-actions',
        title: 'Lưu tạm và Hoàn thành',
        content:
          '"Lưu tạm" giữ phiếu ở trạng thái Phiếu tạm. "Hoàn thành" hiện hộp xác nhận rồi trừ tồn kho theo lô, nếu bị khoá thì dòng vàng bên dưới nêu lý do còn thiếu. Tài khoản không có quyền hoàn thành sẽ thấy dòng "Quản lý sẽ hoàn thành phiếu".',
        placement: 'left',
      },
    ],
  },
]
