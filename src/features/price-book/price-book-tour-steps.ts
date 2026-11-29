import type { PageTour } from '@/features/guided-tour'

// Tour trang Thiết lập giá, xếp theo thứ tự nhìn từ trên xuống. Nhãn giao diện trích đúng như trong code.
// Bước nút "Thêm theo công thức" chỉ có khi đang chọn đúng một bảng giá riêng có công thức, tự bị bỏ khi không hiện.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/price-book/'],
    title: 'Thiết lập giá',
    steps: [
      {
        target: 'price-book-header',
        title: 'Thiết lập giá',
        content:
          'Trang này dùng để xem và chỉnh giá bán của hàng hoá, gồm bảng giá chung và các bảng giá riêng theo chi nhánh, người bán, thời gian. Bạn có thể đặt giá trực tiếp trên từng dòng của bảng.',
      },
      {
        target: 'price-book-filters',
        title: 'Cột Bộ lọc',
        content:
          'Chọn các cột "Bảng giá" muốn hiện, rồi thu hẹp danh sách theo Nhóm hàng và Tồn kho. Người có quyền xem giá vốn còn có mục "Giá bán" để so sánh giá bán với giá vốn hoặc giá nhập cuối. Bấm "Bỏ lọc" để xoá điều kiện, hoặc nút tròn ở mép cột để thu gọn.',
        placement: 'right',
      },
      {
        target: 'price-book-search',
        title: 'Ô "Theo mã, tên hàng"',
        content:
          'Gõ để gợi ý hàng hoá theo mã hoặc tên, bấm vào gợi ý để chọn. Khi đã chọn, bảng chỉ còn những hàng này.',
      },
      {
        target: 'price-book-add',
        title: 'Bảng giá mới',
        content:
          'Bấm "Bảng giá" để mở biểu mẫu tạo một bảng giá riêng. Nút này chỉ hiện với tài khoản có quyền chỉnh sửa bảng giá.',
        placement: 'bottom',
      },
      {
        target: 'price-book-formula',
        title: 'Thêm theo công thức',
        content:
          'Khi bạn chỉ chọn một bảng giá riêng có công thức, nút này tính giá theo công thức đó cho các dòng đang lọc và ghi vào bảng. Hệ thống sẽ hỏi xác nhận trước khi áp.',
        placement: 'bottom',
      },
      {
        target: 'price-book-export',
        title: 'Xuất file',
        content:
          'Bấm "Xuất file" để tải về máy các dòng đang lọc dưới dạng file CSV. Nút này chỉ hiện với tài khoản có quyền chỉnh sửa bảng giá.',
        placement: 'bottom',
      },
      {
        target: 'table-view-options',
        title: 'Chọn cột hiển thị',
        content:
          'Bấm "Hiển thị" để bật hoặc tắt các cột thông tin của bảng. Trình duyệt sẽ nhớ lựa chọn của bạn cho lần sau.',
        placement: 'bottom',
      },
      {
        target: 'price-book-table',
        title: 'Bảng giá hàng hoá',
        content:
          'Mỗi dòng là một hàng hoá theo đơn vị tính, kèm cột giá của các bảng giá bạn đã chọn. Hai ô dưới tiêu đề giúp tìm nhanh theo mã hoặc tên hàng, và tài khoản có quyền chỉnh sửa có thể nhập giá thẳng vào ô giá.',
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
