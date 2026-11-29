import type { PageTour } from '@/features/guided-tour'

// Tour trang Ghép mã thuốc, xếp theo thứ tự nhìn từ trên xuống. Dòng thống kê chỉ hiện khi đã tải xong số liệu.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/dqg-mapping/'],
    title: 'Ghép mã thuốc',
    steps: [
      {
        target: 'dqg-mapping-header',
        title: 'Ghép mã thuốc',
        content:
          'Trang này dùng để ghép thuốc và đơn vị của nhà thuốc với mã trong danh mục CSDL Dược Quốc gia. Thuốc chưa ghép đủ thì chứng từ chứa thuốc đó không gửi lên được.',
      },
      {
        target: 'dqg-mapping-summary',
        title: 'Số thuốc chưa ghép',
        content:
          'Dòng này cho biết còn bao nhiêu thuốc chưa ghép mã đầy đủ, hoặc báo tất cả đã ghép xong.',
      },
      {
        target: 'table-search',
        title: 'Ô tìm kiếm',
        content:
          'Gõ mã, tên, hoạt chất hoặc số đăng ký để lọc danh sách ngay trên bảng.',
      },
      {
        target: 'dqg-mapping-only-unmapped',
        title: 'Chỉ thuốc chưa ghép đủ',
        content:
          'Mặc định bảng chỉ hiện thuốc chưa ghép đủ vì đó là việc cần làm. Bấm nút này để xem tất cả thuốc, bấm lại để quay về danh sách cần ghép.',
      },
      {
        target: 'table-pagination',
        title: 'Phân trang',
        content:
          'Chuyển trang để duyệt hết danh sách. Ở mỗi dòng, bấm "Ghép mã" (hoặc "Sửa") để mở khung chọn mã thuốc quốc gia từ gợi ý hoặc tìm tay rồi ghép từng đơn vị. Tài khoản không có quyền sửa chỉ thấy nút "Xem".',
        placement: 'top',
      },
    ],
  },
]
