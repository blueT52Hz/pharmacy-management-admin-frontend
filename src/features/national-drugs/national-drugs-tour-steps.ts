import type { PageTour } from '@/features/guided-tour'

// Tour trang Danh sách thuốc quốc gia, xếp theo thứ tự nhìn từ trên xuống. Nhãn giao diện trích đúng như trong code.
// Nút "Đồng bộ CSDL Dược" chỉ hiện với tài khoản có quyền đồng bộ nên bước này tự bị bỏ khi không hiển thị.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/national-drugs/'],
    title: 'Danh sách thuốc',
    steps: [
      {
        target: 'national-drugs-header',
        title: 'Danh sách thuốc',
        content:
          'Trang này dùng để tra cứu danh mục thuốc của CSDL Dược quốc gia, chỉ đọc và được đồng bộ từ CSDL Dược. Từ đây bạn có thể đưa một thuốc vào danh mục hàng hoá của cửa hàng.',
      },
      {
        target: 'national-drugs-search',
        title: 'Ô tìm kiếm',
        content:
          'Chọn tìm theo Tên thuốc, Số đăng ký, Hoạt chất hoặc Hãng SX ở ô bên trái, rồi gõ từ khoá. Danh sách tự lọc sau khi bạn ngừng gõ.',
      },
      {
        target: 'national-drugs-sync',
        title: 'Đồng bộ CSDL Dược',
        content:
          'Bấm để kéo danh mục thuốc mới nhất từ nguồn CSDL Dược về hệ thống. Nút này chỉ hiện với tài khoản có quyền đồng bộ.',
        placement: 'bottom',
      },
      {
        target: 'national-drugs-export',
        title: 'Xuất file',
        content: 'Bấm "Xuất file" để tải về máy toàn bộ kết quả đang tìm, ở mọi trang, dưới dạng file CSV.',
        placement: 'bottom',
      },
      {
        target: 'table-view-options',
        title: 'Chọn cột hiển thị',
        content:
          'Bấm "Hiển thị" để bật hoặc tắt các cột như Số đăng ký, Hãng SX, Nước SX. Trình duyệt sẽ nhớ lựa chọn của bạn cho lần sau.',
        placement: 'bottom',
      },
      {
        target: 'national-drugs-table',
        title: 'Bảng thuốc quốc gia',
        content:
          'Mỗi dòng là một thuốc trong danh mục quốc gia. Cột "Trong cửa hàng" cho biết thuốc đã có trong hàng hoá chưa, nếu chưa thì tài khoản có quyền tạo hàng sẽ thấy nút "Thêm vào hàng hóa".',
        placement: 'top',
      },
      {
        target: 'table-pagination',
        title: 'Phân trang',
        content: 'Chuyển trang và chọn số dòng mỗi trang ở đây.',
        placement: 'top',
      },
    ],
  },
]
