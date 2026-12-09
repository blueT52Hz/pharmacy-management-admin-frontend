import type { PageTour } from '@/features/guided-tour'

// Tour trang Thiết lập giá, xếp theo thứ tự nhìn từ trên xuống. Nhãn giao diện trích đúng như trong code.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/price-book/'],
    title: 'Thiết lập giá',
    steps: [
      {
        target: 'price-book-header',
        title: 'Thiết lập giá',
        content:
          'Trang này dùng để xem và sửa giá bán chung của từng sản phẩm, áp dụng cho mọi chi nhánh. Chỉ quản trị toàn chuỗi mới vào được trang này.',
      },
      {
        target: 'price-book-filters',
        title: 'Cột Bộ lọc',
        content:
          'Thu hẹp danh sách theo Nhóm hàng. Bấm "Bỏ lọc" để xoá điều kiện, hoặc mũi tên ở góc phải tiêu đề "Bộ lọc" để thu gọn cột.',
        placement: 'right',
      },
      {
        target: 'price-book-search',
        title: 'Ô "Theo mã, tên hàng"',
        content:
          'Gõ để gợi ý hàng hoá theo mã hoặc tên, bấm vào gợi ý để chọn. Khi đã chọn, bảng chỉ còn hàng này.',
      },
      {
        target: 'price-book-export',
        title: 'Xuất file',
        content: 'Bấm "Xuất file" để tải về máy các dòng đang lọc dưới dạng file CSV (mã, tên, ĐVT, giá chung).',
        placement: 'bottom',
      },
      {
        target: 'price-book-table',
        title: 'Bảng giá chung',
        content:
          'Mỗi hàng hoá hiển thị đơn vị nhỏ nhất. Bấm mũi tên cạnh tên hàng để xem giá theo từng đơn vị khác. Hai ô dưới tiêu đề giúp tìm nhanh theo mã hoặc tên hàng. Nhập giá thẳng vào ô "Giá chung" rồi bấm Enter để lưu, Esc để huỷ; giá tối thiểu là 1 đồng.',
        placement: 'top',
      },
      {
        target: 'table-pagination',
        title: 'Phân trang',
        content: 'Chuyển trang và chọn số hàng hoá mỗi trang ở đây.',
        placement: 'bottom',
      },
    ],
  },
]
