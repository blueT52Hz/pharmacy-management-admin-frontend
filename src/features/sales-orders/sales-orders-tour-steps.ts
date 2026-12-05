import type { PageTour } from '@/features/guided-tour'

// Tour trang Hoá đơn bán. Bảng này dùng khung chung nên bước "bảng" trỏ vào nút thao tác của dòng đầu tiên.
// Nhãn trạng thái trích đúng như trong code khi chạy với dữ liệu thật (Chờ thu, Hoàn tất, Đã huỷ).
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/sales-orders/'],
    title: 'Hoá đơn bán',
    steps: [
      {
        target: 'sales-orders-header',
        title: 'Hoá đơn bán',
        content:
          'Trang này dùng để tra cứu các hoá đơn đã bán, kèm lô đã xuất để truy xuất khi cần thu hồi. Danh sách theo chi nhánh đang chọn, hoặc mọi chi nhánh khi xem Toàn chuỗi. Hoá đơn mới được lập ở màn Bán hàng.',
      },
      {
        target: 'sales-orders-filters',
        title: 'Tìm và lọc hoá đơn',
        content:
          'Gõ mã hoá đơn hoặc số điện thoại khách vào ô tìm, và bấm nút "Trạng thái" bên cạnh để chỉ xem hoá đơn theo trạng thái (Chờ thu, Hoàn tất, Đã huỷ). Bấm "Bỏ lọc" để xoá điều kiện. Khi chạy với dữ liệu thật, hệ thống chỉ lọc được một trạng thái mỗi lần.',
      },
      {
        target: 'table-view-options',
        title: 'Chọn cột hiển thị',
        content:
          'Bấm "Hiển thị" để bật hoặc tắt các cột trong bảng, ví dụ cột "Bảng giá" đang ẩn sẵn.',
        placement: 'bottom',
      },
      {
        target: 'sales-orders-row-actions',
        title: 'Bảng hoá đơn và thao tác',
        content:
          'Mỗi dòng là một hoá đơn với mã, thời điểm bán, khách hàng, số mặt hàng, tổng tiền, hình thức thanh toán và trạng thái. Bấm mã hoá đơn hoặc nút con mắt cuối dòng để "Xem chi tiết". Tuỳ trạng thái và quyền của bạn, nút ba chấm bên cạnh còn có menu với "Hoàn tất", "Huỷ đơn" hoặc "Huỷ hoá đơn".',
        placement: 'left',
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
