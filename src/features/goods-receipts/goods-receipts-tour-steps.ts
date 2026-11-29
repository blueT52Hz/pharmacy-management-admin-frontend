import type { PageTour } from '@/features/guided-tour'

// Tour danh sách phiếu nhập hàng, xếp từ trên xuống. Cột lọc trái chỉ hiện từ màn rộng (lg), nút "Nhập hàng"
// và "Xuất file" chỉ hiện với tài khoản có quyền tương ứng; bước thiếu phần tử tự bị bỏ.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/goods-receipts/'],
    title: 'Nhập hàng',
    steps: [
      {
        target: 'goods-receipts-header',
        title: 'Nhập hàng',
        content:
          'Trang này dùng để xem và lập phiếu nhập hàng từ nhà cung cấp. Danh sách theo chi nhánh đang chọn, hoặc mọi chi nhánh khi xem Toàn chuỗi. Chỉ khi hoàn thành phiếu, hàng mới được cộng vào tồn kho theo lô.',
      },
      {
        target: 'goods-receipts-filters',
        title: 'Cột Bộ lọc',
        content:
          'Thu hẹp danh sách theo Trạng thái (Phiếu tạm, Đã nhập hàng, Đã huỷ), Thời gian, Người tạo, Số hóa đơn đầu vào và Người nhập. Bấm "Bỏ lọc" để xoá điều kiện, hoặc nút tròn ở mép phải để thu gọn cột này.',
        placement: 'right',
      },
      {
        target: 'goods-receipts-search',
        title: 'Tìm theo mã phiếu',
        content:
          'Gõ mã phiếu vào ô "Theo mã phiếu nhập", danh sách tự lọc sau khi bạn ngừng gõ. Nút ở cuối ô mở tìm kiếm nâng cao để kết hợp thêm điều kiện.',
      },
      {
        target: 'goods-receipts-add',
        title: 'Lập phiếu nhập',
        content:
          'Bấm "Nhập hàng" để mở màn lập phiếu mới. Nút này chỉ hiện với tài khoản có quyền lập phiếu nhập.',
        placement: 'bottom',
      },
      {
        target: 'goods-receipts-export',
        title: 'Xuất file',
        content:
          'Chọn "File tổng quan" hoặc "File chi tiết" để tải danh sách về máy. Nếu bạn tick chọn một số phiếu, chỉ các phiếu đó được xuất. Nút này chỉ hiện với tài khoản được xem giá vốn.',
        placement: 'bottom',
      },
      {
        target: 'table-view-options',
        title: 'Chọn cột hiển thị',
        content:
          'Bấm "Hiển thị" để bật hoặc tắt các cột trong bảng. Trình duyệt sẽ nhớ lựa chọn của bạn cho lần sau.',
        placement: 'bottom',
      },
      {
        target: 'goods-receipts-table',
        title: 'Bảng phiếu nhập',
        content:
          'Mỗi dòng là một phiếu, dòng tổng ngay dưới tiêu đề cộng mọi phiếu khớp bộ lọc. Bấm vào một dòng để xem chi tiết ngay bên dưới, từ đó bạn mở phiếu để sửa (với phiếu tạm) hoặc thao tác tiếp.',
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
