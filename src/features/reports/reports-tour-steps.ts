import type { PageTour } from '@/features/guided-tour'

// Tour trang Báo cáo (doanh thu và kho). Bước chỉ có ở một tab (thẻ số liệu, biểu đồ, Top 10 của tab Doanh thu)
// hoặc ở một số tài khoản tự bị bỏ khi phần tử không hiển thị.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/reports/'],
    title: 'Báo cáo',
    steps: [
      {
        target: 'reports-header',
        title: 'Trang Báo cáo',
        content:
          'Trang này dùng để xem doanh thu, tồn kho và hàng cận hạn. Toàn chuỗi mặc định gộp mọi chi nhánh, còn chế độ chi nhánh mặc định theo chi nhánh bạn đang chọn.',
      },
      {
        target: 'reports-tabs',
        title: 'Các tab báo cáo',
        content:
          'Chuyển giữa Doanh thu, Tồn kho và Cận hạn. Tab Sắp hết hàng và Xuất nhập tồn chỉ hiện với tài khoản có quyền xem kho.',
        placement: 'bottom',
      },
      {
        target: 'reports-filters',
        title: 'Khoảng ngày và chi nhánh',
        content:
          'Ở tab Doanh thu và Xuất nhập tồn, bấm 7, 30 hoặc 90 ngày hoặc chọn ngày ở ô "Từ" và "Đến". Chọn chi nhánh ở bộ chọn bên cạnh khi bạn có nhiều chi nhánh, còn tab Tồn kho và Cận hạn là số liệu hiện tại nên không có khoảng ngày.',
        placement: 'bottom',
      },
      {
        target: 'reports-sales-kpis',
        title: 'Các thẻ số liệu doanh thu',
        content:
          'Xem Tổng doanh thu, Số hoá đơn, Giá trị trung bình / hoá đơn và Ngày bán tốt nhất trong khoảng đã chọn. Khi hệ thống trả về dữ liệu giá vốn sẽ có thêm Lãi gộp và Giá vốn hàng bán.',
      },
      {
        target: 'reports-sales-chart',
        title: 'Doanh thu theo ngày',
        content:
          'Biểu đồ cho thấy doanh thu từng ngày, ngày không có hoá đơn được tính 0 đồng.',
        placement: 'top',
      },
      {
        target: 'reports-sales-top-drugs',
        title: 'Top 10 thuốc',
        content:
          'Bảng xếp 10 thuốc theo doanh thu, số lượng tính theo đơn vị gốc. Nếu có dữ liệu lãi gộp, bấm "Lãi gộp" ở góc bảng để xếp theo lãi.',
        placement: 'top',
      },
      {
        target: 'reports-content',
        title: 'Nội dung của tab đang xem',
        content:
          'Phần này đổi theo tab bạn chọn, ví dụ Tồn kho cho số lô, giá trị tồn ước tính và phân bố hạn dùng, Cận hạn liệt kê các lô gần hết hạn. Chuyển tab ở thanh phía trên để xem các báo cáo khác.',
        placement: 'top',
      },
    ],
  },
]
