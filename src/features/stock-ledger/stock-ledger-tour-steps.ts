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
          'Trang này dùng để xem mọi lần nhập, bán, chuyển, điều chỉnh, xuất huỷ làm thay đổi tồn kho, mới nhất ở trên cùng.',
      },
      {
        target: 'stock-ledger-note',
        title: 'Cách đọc sổ kho',
        content:
          '"Tồn lô sau" là tồn của riêng lô ở dòng đó. Chọn một hàng và một chi nhánh để xem thêm cột "Tồn thuốc sau", là tồn tổng mọi lô của hàng sau từng giao dịch.',
        placement: 'bottom',
      },
      {
        target: 'stock-ledger-filters',
        title: 'Bộ lọc',
        content:
          'Lọc theo chi nhánh, hàng hoá, Loại biến động, Loại chứng từ và khoảng ngày Từ - Đến. Bấm "Bỏ lọc" để xoá điều kiện.',
        placement: 'bottom',
      },
      {
        target: 'stock-ledger-table',
        title: 'Bảng biến động kho',
        content:
          'Mỗi dòng là một giao dịch kho: thời gian, loại, chứng từ, hàng, lô, số lượng, tồn sau giao dịch, giá vốn và người thực hiện. Bấm "Xem thêm" ở cuối bảng để nạp thêm các giao dịch cũ hơn.',
        placement: 'top',
      },
    ],
  },
]
