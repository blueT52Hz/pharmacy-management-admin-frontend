import type { PageTour } from '@/features/guided-tour'

// Tour trang Trả hàng nhập: danh sách phiếu và màn lập phiếu (tạo mới / mở phiếu tạm). Nhãn trích đúng như trong code.
// Bước gắn với nút/cột theo quyền hoặc khối tự ẩn (cột lọc thu gọn, bảng khi chưa có hàng) sẽ tự bị bỏ khi phần tử không hiển thị.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/purchase-returns/'],
    title: 'Trả hàng nhập',
    steps: [
      {
        target: 'purchase-returns-header',
        title: 'Trả hàng nhập',
        content:
          'Trang này dùng để lập và theo dõi các phiếu trả hàng lại cho nhà cung cấp. Chỉ khi phiếu được hoàn thành thì tồn kho mới bị trừ theo lô và công nợ nhà cung cấp mới giảm.',
      },
      {
        target: 'purchase-returns-filters',
        title: 'Cột Bộ lọc',
        content:
          'Lọc phiếu theo Trạng thái (Phiếu tạm, Đã trả hàng, Đã huỷ), Thời gian, Người tạo và Người trả. Mục "Chi phí nhập hoàn lại" chỉ hiện khi cửa hàng bật chi phí nhập hàng. Bấm "Bỏ lọc" để xoá điều kiện, hoặc nút ở mép cột để thu gọn.',
        placement: 'right',
      },
      {
        target: 'purchase-returns-search',
        title: 'Ô tìm kiếm',
        content:
          'Gõ mã phiếu vào ô "Theo mã phiếu trả", danh sách tự lọc sau khi bạn ngừng gõ. Nút mũi tên ở đầu bên phải ô mở "Tìm kiếm nâng cao" để tìm theo mã hoặc tên hàng, nhà cung cấp, và bấm "Mở rộng" để thêm mã phiếu nhập, ghi chú.',
        placement: 'bottom',
      },
      {
        target: 'purchase-returns-add',
        title: 'Tạo phiếu trả hàng',
        content: 'Bấm "Trả hàng nhập" để mở màn lập phiếu mới. Nút này chỉ hiện với tài khoản có quyền tạo phiếu.',
        placement: 'bottom',
      },
      {
        target: 'purchase-returns-export',
        title: 'Xuất file',
        content:
          'Chọn "File tổng quan" hoặc "File chi tiết" để tải danh sách về máy. Nếu bạn tick chọn một số phiếu, chỉ các phiếu đó được xuất. Nút này chỉ hiện với tài khoản được xem giá nhập.',
        placement: 'bottom',
      },
      {
        target: 'table-view-options',
        title: 'Chọn cột hiển thị',
        content:
          'Bấm "Hiển thị" để bật hoặc tắt các cột như Mã nhập hàng, Người trả, Người tạo hay Chi phí nhập hoàn lại. Trình duyệt sẽ nhớ lựa chọn của bạn cho lần sau.',
        placement: 'bottom',
      },
      {
        target: 'purchase-returns-table',
        title: 'Bảng phiếu trả hàng',
        content:
          'Mỗi dòng là một phiếu. Bấm vào dòng để mở chi tiết ngay bên dưới, kèm các nút Huỷ, Sao chép, Xuất file, và "Mở phiếu" với phiếu tạm. Dòng tổng ngay dưới tiêu đề cột cộng các phiếu khớp bộ lọc, không tính phiếu đã huỷ.',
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
    routeIds: ['/_authenticated/purchase-returns/new', '/_authenticated/purchase-returns/$id'],
    title: 'Lập phiếu trả hàng nhập',
    steps: [
      {
        target: 'purchase-returns-editor-header',
        title: 'Thêm hàng vào phiếu',
        content:
          'Nút mũi tên quay về danh sách phiếu. Với phiếu trả nhanh, gõ mã, tên, barcode hoặc số đăng ký vào ô "Tìm hàng hóa theo mã, tên, barcode, số đăng ký (F3)" để thêm hàng, mỗi lần chọn cộng thêm 1, hoặc bấm "Chọn file dữ liệu" để thêm nhiều hàng từ file Excel (cột Mã hàng, Số lượng; Số lô, Giá trả lại, Ghi chú tuỳ chọn; có "Tải file mẫu"). Phiếu tạo từ phiếu nhập gốc có sẵn danh sách hàng và không thêm hay xoá hàng được.',
        placement: 'bottom',
      },
      {
        target: 'purchase-returns-editor-lines',
        title: 'Bảng hàng trả',
        content:
          'Nhập Số lượng trả, ô nhỏ "/tối đa" bên dưới cho biết mức còn trả được, vượt mức thì ô báo đỏ. Hàng quản lý theo lô nhập số lượng ở từng dòng lô. Có thể sửa "Giá trả lại" và thêm ghi chú theo hàng.',
        placement: 'top',
      },
      {
        target: 'purchase-returns-editor-panel',
        title: 'Thông tin phiếu',
        content:
          'Chọn Người trả, Thời gian trả và Nhà cung cấp, hoặc để mã trống để hệ thống tự sinh. Ngày chứng từ chỉ được lùi tối đa 7 ngày và không ở tương lai. Cuối cột là Lý do trả hàng nếu cửa hàng yêu cầu và ô Ghi chú.',
        placement: 'left',
      },
      {
        target: 'purchase-returns-editor-amounts',
        title: 'Tiền của phiếu',
        content:
          'Xem Tổng tiền hàng, nhập Giảm giá và với phiếu trả theo phiếu nhập còn có Chi phí nhập hoàn lại. Dòng "Nhà cung cấp cần trả" là số tiền sau cùng. Tài khoản có quyền xem công nợ nhà cung cấp còn thấy Tiền nhà cung cấp trả, Hình thức trả và phần Tính vào công nợ.',
        placement: 'left',
      },
      {
        target: 'purchase-returns-editor-actions',
        title: 'Lưu tạm và Hoàn thành',
        content:
          '"Lưu tạm" giữ phiếu ở trạng thái Phiếu tạm, chưa ảnh hưởng tồn kho. "Hoàn thành" hiện hộp xác nhận, sau đó trừ tồn theo lô và giảm công nợ nhà cung cấp. Nếu nút bị khoá, dòng vàng bên dưới nêu lý do còn thiếu.',
        placement: 'left',
      },
    ],
  },
]
