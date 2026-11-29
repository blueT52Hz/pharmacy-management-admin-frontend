import type { PageTour } from '@/features/guided-tour'

// Tour trang Báo cáo cuối ngày. Trang cần quyền xem báo cáo và dữ liệu thật; các bước chỉ có khi ngày đó có
// giao dịch (thẻ số liệu, các bảng) hoặc khi xem nhiều chi nhánh (bảng Theo chi nhánh) tự bị bỏ khi không hiển thị.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/end-of-day-report/'],
    title: 'Báo cáo cuối ngày',
    steps: [
      {
        target: 'end-of-day-header',
        title: 'Báo cáo cuối ngày',
        content:
          'Trang này dùng để chốt két cuối ngày: tiền thu bán hàng, tiền hoàn cho khách và tiền chi trả nhà cung cấp trong một ngày. Chỉ tài khoản có quyền xem báo cáo mới mở được trang này.',
      },
      {
        target: 'end-of-day-date',
        title: 'Chọn ngày',
        content:
          'Dùng hai mũi tên để lùi hoặc tiến từng ngày, gõ ngày vào ô, hoặc bấm "Hôm nay" để về ngày hiện tại. Không chọn được ngày trong tương lai. Nếu bạn có nhiều chi nhánh, ô chọn chi nhánh nằm ngay cạnh để gộp hoặc tách số liệu.',
        placement: 'bottom',
      },
      {
        target: 'end-of-day-note',
        title: 'Cách tính số liệu',
        content:
          'Tiền hoàn cho khách tính vào ngày hoàn, kể cả hoá đơn bán từ hôm trước, nên có thể khác báo cáo Doanh thu. Số liệu có thể trễ tối đa 1 phút.',
        placement: 'bottom',
      },
      {
        target: 'end-of-day-kpis',
        title: 'Các thẻ số liệu',
        content:
          'Sáu thẻ cho biết Thu bán hàng, Hoàn tiền khách, Thực thu bán hàng, Chi trả nhà cung cấp, Nhập hàng và Tiền mặt ròng (tiền két thay đổi trong ngày). Số âm được tô đỏ.',
        placement: 'bottom',
      },
      {
        target: 'end-of-day-methods',
        title: 'Theo hình thức thanh toán',
        content:
          'Bảng tách thu, hoàn, chi nhà cung cấp và phần còn lại theo từng hình thức thanh toán. Dùng để chốt két và đối chiếu sao kê ngân hàng hoặc máy POS thẻ.',
        placement: 'top',
      },
      {
        target: 'end-of-day-branches',
        title: 'Theo chi nhánh',
        content:
          'Khi xem Toàn chuỗi hoặc nhiều chi nhánh, mỗi chi nhánh một dòng với số hoá đơn, thu, hoàn, nhập hàng và chi nhà cung cấp, dòng Tổng ở cuối.',
        placement: 'top',
      },
      {
        target: 'end-of-day-top-products',
        title: 'Top 10 sản phẩm bán trong ngày',
        content: 'Mười sản phẩm có tiền bán cao nhất trong ngày; số lượng tính theo đơn vị gốc.',
        placement: 'top',
      },
      {
        target: 'end-of-day-staff',
        title: 'Theo nhân viên',
        content:
          'Số hoá đơn và thực thu (thu trừ hoàn) của từng nhân viên trong ngày. Nhân viên chỉ có hoàn tiền sẽ có số âm.',
        placement: 'top',
      },
    ],
  },
]
