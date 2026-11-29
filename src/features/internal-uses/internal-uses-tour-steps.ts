import type { PageTour } from '@/features/guided-tour'

// Tour trang Xuất dùng nội bộ: danh sách phiếu và màn lập phiếu (tạo mới / mở phiếu tạm). Nhãn trích đúng như trong code.
// Bước gắn với nút/cột theo quyền hoặc khối tự ẩn (cột lọc thu gọn, bảng khi chưa có hàng) sẽ tự bị bỏ khi phần tử không hiển thị.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/internal-uses/'],
    title: 'Xuất dùng nội bộ',
    steps: [
      {
        target: 'internal-uses-header',
        title: 'Xuất dùng nội bộ',
        content:
          'Trang này dùng để lập và theo dõi các phiếu lấy thuốc, vật tư ra dùng trong nhà thuốc. Chỉ khi phiếu được hoàn thành thì tồn kho mới bị trừ theo lô.',
      },
      {
        target: 'internal-uses-filters',
        title: 'Cột Bộ lọc',
        content:
          'Lọc phiếu theo Thời gian, Trạng thái (Phiếu tạm, Hoàn thành, Đã huỷ), Người tạo, Người xuất dùng nội bộ, Loại xuất và Người nhận. Ở mục Loại xuất, tài khoản có quyền sẽ thấy nút "Tạo mới" để quản lý danh mục loại xuất. Bấm "Bỏ lọc" để xoá điều kiện, hoặc nút ở mép cột để thu gọn.',
        placement: 'right',
      },
      {
        target: 'internal-uses-search',
        title: 'Ô tìm kiếm',
        content: 'Gõ mã phiếu vào ô "Theo mã xuất dùng nội bộ", danh sách tự lọc sau khi bạn ngừng gõ.',
        placement: 'bottom',
      },
      {
        target: 'internal-uses-add',
        title: 'Tạo phiếu xuất dùng',
        content: 'Bấm "Xuất dùng nội bộ" để mở màn lập phiếu mới. Nút này chỉ hiện với tài khoản có quyền tạo phiếu.',
        placement: 'bottom',
      },
      {
        target: 'internal-uses-export',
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
        target: 'internal-uses-table',
        title: 'Bảng phiếu xuất dùng',
        content:
          'Mỗi dòng là một phiếu. Bấm vào dòng để mở chi tiết ngay bên dưới, gồm loại xuất, người xuất, người nhận, danh sách lô và các nút Huỷ, Sao chép, Xuất file, "Mở phiếu".',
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
    routeIds: ['/_authenticated/internal-uses/new', '/_authenticated/internal-uses/$id'],
    title: 'Lập phiếu xuất dùng nội bộ',
    steps: [
      {
        target: 'internal-uses-editor-header',
        title: 'Thêm hàng cần xuất',
        content:
          'Nút mũi tên quay về danh sách phiếu. Gõ mã hoặc tên vào ô "Tìm hàng hóa theo mã hoặc tên (F3)" hoặc dùng "Nhập từ Excel" (có "Tải file mẫu") để thêm nhiều hàng một lần; phiếu trống thì danh sách hàng hiện sẵn bên dưới, còn khi phiếu đã có hàng thì nút "Chọn từ danh sách" mới hiện để mở lại. Các nút này chỉ hiện khi phiếu còn sửa được.',
        placement: 'bottom',
      },
      {
        target: 'internal-uses-editor-lines',
        title: 'Bảng hàng xuất',
        content:
          'Nhập "SL xuất" cho từng hàng, với hàng có nhiều lô bấm tên hàng để mở từng lô và sửa riêng. Số lượng vượt tồn của lô sẽ báo đỏ. Cột Giá vốn và Giá trị xuất cho biết giá trị hàng lấy ra.',
        placement: 'top',
      },
      {
        target: 'internal-uses-editor-panel',
        title: 'Thông tin phiếu',
        content:
          'Chọn Người xuất, Người nhận (có thể để trống) và Thời gian, ngày chứng từ chỉ được lùi tối đa 7 ngày và không ở tương lai. Nếu cửa hàng yêu cầu, ô Lý do là bắt buộc, ngoài ra có thể ghi chú thêm.',
        placement: 'left',
      },
      {
        target: 'internal-uses-editor-code-type',
        title: 'Mã phiếu và Loại xuất',
        content:
          'Để trống Mã phiếu thì hệ thống tự sinh. Phải chọn Loại xuất thì mới hoàn thành được phiếu, tài khoản có quyền còn thêm loại mới ngay trong danh sách chọn.',
        placement: 'left',
      },
      {
        target: 'internal-uses-editor-summary',
        title: 'Tổng kết phiếu',
        content: 'Xem lại Số mặt hàng, Tổng SL xuất và Tổng giá trị trước khi hoàn thành.',
        placement: 'left',
      },
      {
        target: 'internal-uses-editor-actions',
        title: 'Lưu tạm và Hoàn thành',
        content:
          '"Lưu tạm" giữ phiếu ở trạng thái Phiếu tạm. "Hoàn thành" hiện hộp xác nhận rồi trừ tồn kho theo lô, nếu bị khoá thì dòng vàng bên dưới nêu lý do còn thiếu. Tài khoản không có quyền hoàn thành sẽ thấy dòng "Quản lý sẽ hoàn thành phiếu".',
        placement: 'left',
      },
    ],
  },
]
