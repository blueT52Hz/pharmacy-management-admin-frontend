import type { PageTour } from '@/features/guided-tour'

// Tour trang Sổ kho, xếp theo thứ tự nhìn từ trên xuống. Nhãn giao diện trích đúng như trong code.
// Các vùng chỉ hiện khi có quyền xem kho và dữ liệu kho thật; thiếu thì bước tự bị bỏ.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/stock-ledger/'],
    title: 'Sổ kho',
    steps: [
      {
        target: 'stock-ledger-header',
        title: 'Sổ kho',
        content:
          'Trang này dùng để xem mọi lần nhập, bán, chuyển, kiểm kho, xuất dùng nội bộ, xuất huỷ làm thay đổi tồn kho, mới nhất ở trên cùng.',
      },
      {
        target: 'stock-ledger-note',
        title: 'Cách đọc sổ kho',
        content:
          'Bấm vào một phiếu để xem từng hàng, lô và việc có gửi lên CSDL Dược hay không. Chọn một hàng để chuyển sang thẻ kho từng giao dịch, có "Tồn lô sau" (tồn riêng của lô) và "Tồn thuốc sau" (tồn tổng mọi lô của hàng).',
        placement: 'bottom',
      },
      {
        target: 'stock-ledger-filters',
        title: 'Bộ lọc',
        content:
          'Lọc theo chi nhánh, hàng hoá, Loại biến động (có Kiểm kho và Xuất dùng nội bộ), Loại chứng từ và khoảng ngày Từ - Đến. Chọn một hàng thì bảng chuyển sang thẻ kho. Bấm "Bỏ lọc" để xoá điều kiện.',
        placement: 'bottom',
      },
      {
        target: 'stock-ledger-table',
        title: 'Bảng biến động kho',
        content:
          'Mặc định mỗi dòng là một phiếu: thời gian, loại, chứng từ, số mặt hàng, tổng số lượng, tổng giá trị, người thực hiện và cột "Liên thông CSDL" (Đã gửi, Chưa gửi, Lỗi…). Bấm vào dòng để xem chi tiết từng hàng. Bấm "Xem thêm" ở cuối bảng để nạp thêm các phiếu cũ hơn.',
        placement: 'top',
      },
    ],
  },
]
