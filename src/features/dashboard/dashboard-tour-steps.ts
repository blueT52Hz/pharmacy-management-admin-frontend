import type { PageTour } from '@/features/guided-tour'

// Tour trang Tổng quan. Bước thiếu quyền (Doanh thu) hoặc không áp dụng (Theo chi nhánh chỉ khi xem Toàn chuỗi)
// tự bị bỏ vì phần tử không có trên trang.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/'],
    title: 'Tổng quan',
    steps: [
      {
        target: 'dashboard-header',
        title: 'Trang Tổng quan',
        content:
          'Trang này dùng để xem nhanh tình hình nhà thuốc mỗi ngày. Số liệu theo chi nhánh bạn đang chọn, hoặc gộp cả chuỗi nếu bạn đang xem Toàn chuỗi.',
      },
      {
        target: 'dashboard-overview',
        title: 'Phần Vận hành',
        content:
          'Bốn thẻ cho biết số lô cận hạn dưới 30 ngày, số lô đã hết hạn, hàng đang chuyển đến (hoặc đang đi đường khi xem Toàn chuỗi) và số phiếu chờ xử lý (nhập nháp, điều chuyển chờ duyệt hoặc chờ nhận, kiểm kê chưa chốt). Hai thẻ lô cận hạn và lô đã hết hạn chuyển sang màu đỏ khi có lô cần bạn xử lý.',
      },
      {
        target: 'dashboard-branch-breakdown',
        title: 'Số liệu theo chi nhánh',
        content:
          'Khi xem Toàn chuỗi, bảng này tách các con số trên theo từng chi nhánh để bạn so sánh và biết chi nhánh nào cần chú ý.',
      },
      {
        target: 'dashboard-expiry-alerts',
        title: 'Lô cận hạn cần xử lý',
        content:
          'Danh sách tối đa 10 lô gần hết hạn nhất trong 90 ngày tới, lô đã quá hạn được tô nền đỏ nhạt. Nếu tài khoản có quyền xem báo cáo, bạn có thể bấm "Xem báo cáo cận hạn" để xem đầy đủ.',
      },
      {
        target: 'dashboard-analytics',
        title: 'Doanh thu và tồn kho',
        content:
          'Phần "Doanh thu & tồn kho" cho thấy doanh thu và số hoá đơn 30 ngày gần nhất, biểu đồ doanh thu theo ngày và top 5 thuốc bán chạy. Chỉ tài khoản có quyền xem báo cáo mới thấy phần này.',
      },
    ],
  },
]
