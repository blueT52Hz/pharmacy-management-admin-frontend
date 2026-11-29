import type { PageTour } from '@/features/guided-tour'

// Tour trang Báo cáo nhà cung cấp. Các bước ghi chú, thẻ số liệu, bảng chỉ hiện khi khoảng ngày đã chọn có giao dịch;
// bảng "Theo chi nhánh" chỉ có khi báo cáo gồm nhiều chi nhánh nên tự bị bỏ khi không hiển thị.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/supplier-report/'],
    title: 'Báo cáo nhà cung cấp',
    steps: [
      {
        target: 'supplier-header',
        title: 'Báo cáo nhà cung cấp',
        content:
          'Trang này dùng để xem nhập hàng, trả hàng và công nợ với từng nhà cung cấp trong một khoảng thời gian.',
      },
      {
        target: 'supplier-filters',
        title: 'Khoảng ngày, chi nhánh, nhà cung cấp',
        content:
          'Chọn khoảng ngày bằng nút 7, 30, 90 ngày hoặc ô "Từ" và "Đến", chọn chi nhánh khi bạn có nhiều chi nhánh. Ô "Nhà cung cấp" cho phép xem riêng một nhà cung cấp, mặc định là "Mọi nhà cung cấp".',
        placement: 'bottom',
      },
      {
        target: 'supplier-note',
        title: 'Công nợ tính thế nào',
        content:
          'Nợ cuối kỳ = nợ đầu kỳ + tiền nhập - trả hàng - đã trả ± điều chỉnh. Chỉ tính phiếu nhập và phiếu trả hàng đã hoàn thành.',
      },
      {
        target: 'supplier-kpis',
        title: 'Các thẻ tổng hợp',
        content:
          'Bốn thẻ cho biết Tiền nhập hàng, Trả hàng nhà cung cấp, Đã trả nhà cung cấp và Nợ cuối kỳ. Tài khoản không có quyền xem công nợ sẽ thấy dấu gạch thay cho các số liên quan đến nợ và đã trả.',
      },
      {
        target: 'supplier-table',
        title: 'Bảng theo nhà cung cấp',
        content:
          'Mỗi dòng là một nhà cung cấp với nợ đầu kỳ, đã trả, điều chỉnh và nợ cuối kỳ. Bấm tiêu đề cột để sắp xếp giảm dần, bấm một dòng để xem các phiếu nhập của nhà cung cấp đó.',
        placement: 'top',
      },
      {
        target: 'supplier-branch-table',
        title: 'Bảng theo chi nhánh',
        content:
          'Khi báo cáo gồm nhiều chi nhánh, bảng này tách nhập hàng, trả hàng và công nợ theo từng chi nhánh. Bấm một dòng để xem các phiếu nhập của chi nhánh.',
        placement: 'top',
      },
      {
        target: 'supplier-top-products',
        title: 'Top 10 sản phẩm nhập nhiều nhất',
        content:
          'Bảng xếp 10 sản phẩm theo tiền nhập trong kỳ, số lượng tính theo đơn vị gốc.',
        placement: 'top',
      },
    ],
  },
]
