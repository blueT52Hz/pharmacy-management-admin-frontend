import type { PageTour } from '@/features/guided-tour'

// Tour trang Phiếu kiểm kho: danh sách và trình soạn phiếu (/new và /$id dùng chung giao diện).
// Nhãn giao diện trích đúng như trong code. Bước trỏ vào vùng không hiển thị (cột lọc đã thu gọn,
// nút cần quyền, bảng chưa có hàng) tự bị bỏ.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/stock-counts/'],
    title: 'Phiếu kiểm kho',
    steps: [
      {
        target: 'stock-counts-header',
        title: 'Phiếu kiểm kho',
        content:
          'Trang này dùng để đếm tồn thực tế theo lô và đối chiếu với số trên hệ thống. Thủ kho lưu tạm, quản lý hoàn thành để cân bằng kho.',
      },
      {
        target: 'stock-counts-filters',
        title: 'Cột Bộ lọc',
        content:
          'Lọc phiếu theo thời gian, Trạng thái và Người tạo. Bấm "Bỏ lọc" để xoá điều kiện, hoặc thu gọn cột này khi cần thêm chỗ cho bảng.',
        placement: 'right',
      },
      {
        target: 'stock-counts-search',
        title: 'Ô tìm kiếm',
        content:
          'Gõ mã phiếu kiểm để tìm. Nút "Tìm kiếm nâng cao" bên phải ô này mở thêm các điều kiện tìm khác.',
        placement: 'bottom',
      },
      {
        target: 'stock-counts-add',
        title: 'Kiểm kho',
        content:
          'Bấm "Kiểm kho" để mở trang lập phiếu kiểm mới. Nút này chỉ hiện với tài khoản có quyền kiểm kho.',
        placement: 'bottom',
      },
      {
        target: 'stock-counts-export',
        title: 'Xuất file',
        content:
          'Chọn "File tổng quan" (mỗi phiếu một dòng) hoặc "File chi tiết" (mỗi lô một dòng). Nếu bạn tick chọn một số phiếu thì chỉ xuất các phiếu đó. Nút này chỉ hiện với tài khoản được xem giá nhập.',
        placement: 'bottom',
      },
      {
        target: 'table-view-options',
        title: 'Chọn cột hiển thị',
        content: 'Bấm "Hiển thị" để bật hoặc tắt các cột trong bảng. Trình duyệt sẽ nhớ lựa chọn của bạn.',
        placement: 'bottom',
      },
      {
        target: 'stock-counts-table',
        title: 'Bảng phiếu kiểm kho',
        content:
          'Mỗi dòng là một phiếu. Bấm vào dòng để xem chi tiết ngay bên dưới, bấm tiêu đề cột Mã kiểm kho, Thời gian hoặc Ngày cân bằng để sắp xếp.',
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
    routeIds: ['/_authenticated/stock-counts/new', '/_authenticated/stock-counts/$id'],
    title: 'Lập phiếu kiểm kho',
    steps: [
      {
        target: 'stock-count-editor-header',
        title: 'Kiểm kho',
        content:
          'Trang này dùng để nhập số thực tế đếm được cho từng lô của chi nhánh. Nút mũi tên bên trái đưa bạn về danh sách phiếu kiểm kho. Phiếu đã lưu chỉ xem được, không sửa số.',
        placement: 'bottom',
      },
      {
        target: 'stock-count-editor-toolbar',
        title: 'Thêm hàng vào phiếu',
        content:
          'Gõ mã hoặc tên vào ô tìm để thêm từng hàng, dùng nút "Chọn nhóm hàng" để thêm cả nhóm, "Chọn từ danh sách" để tích chọn nhiều hàng, hoặc "Nhập từ Excel" để nạp số liệu từ file. Các công cụ này ẩn khi phiếu ở chế độ chỉ xem.',
        placement: 'bottom',
      },
      {
        target: 'stock-count-editor-tabs',
        title: 'Các tab lọc dòng',
        content:
          'Chuyển giữa Tất cả, Khớp, Lệch và Chưa kiểm, mỗi tab có số lượng hàng tương ứng, để biết ngay còn việc gì chưa xong.',
        placement: 'bottom',
      },
      {
        target: 'stock-count-editor-table',
        title: 'Bảng kiểm kho',
        content:
          'Mỗi hàng có một dòng tổng, các lô là dòng con để nhập cột "Thực tế". Hệ thống tự tính "SL lệch" và "Giá trị lệch" so với "Tồn kho".',
        placement: 'top',
      },
      {
        target: 'stock-count-editor-side-panel',
        title: 'Thông tin phiếu',
        content:
          'Panel này hiện người tạo, thời gian, mã kiểm kho (để trống thì hệ thống tự sinh), trạng thái, tổng số lượng thực tế, lý do kiểm kho, ghi chú và danh sách "Kiểm gần đây".',
        placement: 'left',
      },
      {
        target: 'stock-count-editor-actions',
        title: 'Lưu và hoàn thành',
        content:
          'Bấm "Lưu tạm" (hoặc "Lập phiếu" với phiếu mới) để lưu, "Hoàn thành" để cân bằng kho theo số đã đếm và không sửa lại được. Nút "Hoàn thành" chỉ dành cho quản lý và bị khoá khi còn lô chưa nhập số thực tế hoặc chưa có lý do.',
        placement: 'left',
      },
    ],
  },
]
