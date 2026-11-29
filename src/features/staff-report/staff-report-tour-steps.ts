import type { PageTour } from '@/features/guided-tour'

// Tour trang Báo cáo nhân viên. Các bước ghi chú, thẻ số liệu, bảng chỉ hiện khi khoảng ngày đã chọn có hoá đơn.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/staff-report/'],
    title: 'Báo cáo nhân viên',
    steps: [
      {
        target: 'staff-header',
        title: 'Báo cáo nhân viên',
        content:
          'Trang này dùng để xem doanh thu, số hoá đơn và lãi gộp theo từng nhân viên bán hàng.',
      },
      {
        target: 'staff-filters',
        title: 'Khoảng ngày và chi nhánh',
        content:
          'Bấm 7, 30 hoặc 90 ngày hoặc chọn ngày ở ô "Từ" và "Đến". Khi bạn có nhiều chi nhánh, chọn chi nhánh cần xem ở bộ chọn bên cạnh.',
        placement: 'bottom',
      },
      {
        target: 'staff-note',
        title: 'Số liệu tính thế nào',
        content:
          'Số liệu tính theo người lập hoá đơn. Doanh thu là tiền thực giữ lại, hoá đơn huỷ sau khi thu bị trừ số tiền đã hoàn, và Lãi gộp = doanh thu - giá vốn.',
      },
      {
        target: 'staff-kpis',
        title: 'Các thẻ tổng hợp',
        content:
          'Bốn thẻ cho biết Doanh thu, Số hoá đơn, Lãi gộp và Huỷ / hoàn tiền của tất cả nhân viên trong khoảng đã chọn.',
      },
      {
        target: 'staff-table',
        title: 'Bảng theo nhân viên',
        content:
          'Mỗi dòng là một nhân viên, kèm số hoá đơn, doanh thu, số huỷ, tiền hoàn, lãi gộp và tỉ trọng doanh thu. Bấm tiêu đề cột để sắp xếp giảm dần theo cột đó.',
        placement: 'top',
      },
    ],
  },
]
