import type { PageTour } from '@/features/guided-tour'

// Tour trang Lô hàng, xếp theo thứ tự nhìn từ trên xuống. Nhãn giao diện trích đúng như trong code.
// Bộ lọc chỉ hiện khi có dữ liệu kho thật và tài khoản có quyền xem kho; thiếu thì bước tự bị bỏ.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/batches/'],
    title: 'Lô hàng',
    steps: [
      {
        target: 'batches-header',
        title: 'Lô hàng',
        content:
          'Trang này dùng để xem toàn bộ lô trong kho: hạn dùng, tồn, giá nhập và trạng thái cách ly hoặc thu hồi của từng lô.',
      },
      {
        target: 'batches-note',
        title: 'Lưu ý khi đọc số liệu',
        content:
          'Lô cách ly hoặc thu hồi vẫn nằm trong kho nhưng không bán được. "Khả dụng" là tồn trừ phần đang giữ cho hoá đơn chưa thu.',
        placement: 'bottom',
      },
      {
        target: 'batches-filters',
        title: 'Tìm và lọc lô',
        content:
          'Gõ số lô, tên hoặc mã hàng để tìm. Chọn chi nhánh (tài khoản có quyền toàn chuỗi mới chọn được "Tất cả chi nhánh"), Trạng thái lô và Hạn dùng để thu hẹp danh sách. Mặc định chỉ hiện lô còn tồn, bỏ tick "Chỉ lô còn tồn" để xem cả lô đã hết, và bấm "Bỏ lọc" để xoá điều kiện.',
        placement: 'bottom',
      },
      {
        target: 'batches-table',
        title: 'Bảng lô hàng',
        content:
          'Mỗi dòng là một lô, sắp theo hạn dùng gần nhất. Bấm vào một dòng để mở thông tin chi tiết của lô và sổ kho của lô đó. Cột giá nhập và giá trị tồn chỉ hiện với tài khoản được xem giá nhập.',
        placement: 'top',
      },
      {
        target: 'batches-pagination',
        title: 'Phân trang',
        content: 'Dùng nút "Trước" và "Sau" để chuyển trang khi danh sách lô dài. Phía trái cho biết tổng số lô.',
        placement: 'top',
      },
    ],
  },
]
