import type { PageTour } from '@/features/guided-tour'

// Tour trang Danh sách thuốc, xếp theo thứ tự nhìn từ trên xuống. Nhãn giao diện trích đúng như trong code.
// Ô lọc nguồn, "Bản nháp từ ảnh", "Thêm thuốc", "Đồng bộ CSDL Dược" phụ thuộc quyền / chế độ mock / có bản nháp hay
// không nên các bước này tự bị bỏ khi phần tử không hiển thị.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/drug-catalog/'],
    title: 'Danh sách thuốc',
    steps: [
      {
        target: 'national-drugs-header',
        title: 'Danh sách thuốc',
        content:
          'Danh mục thuốc nhà thuốc được phép bán, gồm thuốc đồng bộ từ CSDL Dược quốc gia (chỉ đọc) và thuốc có nhãn "Tự thêm" (thêm, sửa, xoá được nếu bạn có quyền). Từ đây bạn có thể đưa một thuốc vào danh mục hàng hoá.',
      },
      {
        target: 'national-drugs-search',
        title: 'Ô tìm kiếm',
        content:
          'Chọn tìm theo Tên thuốc, Số đăng ký, Hoạt chất hoặc Hãng SX ở ô bên trái, rồi gõ từ khoá. Danh sách tự lọc sau khi bạn ngừng gõ.',
      },
      {
        target: 'national-drugs-source',
        title: 'Lọc theo nguồn',
        content: 'Chọn "Tất cả nguồn", "CSDL Dược QG" hoặc "Tự thêm" để thu hẹp danh sách.',
      },
      {
        target: 'national-drugs-drafts',
        title: 'Bản nháp từ ảnh',
        content:
          'Danh sách các lần đọc ảnh tờ hướng dẫn sử dụng chưa lưu thành thuốc. Bấm "Mở" ở bản nháp đã đọc xong để kiểm tra form điền sẵn rồi lưu. Nút này chỉ hiện khi đang có bản nháp.',
        placement: 'bottom',
      },
      {
        target: 'national-drugs-add',
        title: 'Thêm thuốc',
        content:
          'Bấm để thêm thuốc chưa có trong CSDL Dược. Trong biểu mẫu, nút "Nhập từ ảnh" (nếu có) cho phép tải ảnh tờ hướng dẫn sử dụng để điền sẵn thông tin. Lưu xong có thể bấm "Tạo hàng hóa luôn" trên thông báo.',
        placement: 'bottom',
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
        title: 'Bảng thuốc',
        content:
          'Mỗi dòng là một thuốc trong danh mục. Cột "Trong cửa hàng" cho biết thuốc đã có trong hàng hoá chưa, nếu chưa thì tài khoản có quyền tạo hàng sẽ thấy nút "Thêm vào hàng hóa". Dòng "Tự thêm" có thêm menu ba chấm để "Sửa" hoặc "Xoá" khi bạn có quyền.',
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
