import type { PageTour } from '@/features/guided-tour'

// Tour trang Nhà sản xuất, xếp theo thứ tự nhìn từ trên xuống. Nhãn giao diện trích đúng như trong code.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/manufacturers/'],
    title: 'Nhà sản xuất',
    steps: [
      {
        target: 'manufacturers-header',
        title: 'Nhà sản xuất',
        content:
          'Trang này dùng để quản lý các hãng sản xuất hàng hoá, kèm quốc gia và trạng thái sử dụng. Hãng sản xuất được chọn khi bạn khai báo hàng hoá.',
      },
      {
        target: 'manufacturers-add',
        title: 'Thêm nhà sản xuất',
        content:
          'Bấm "Thêm nhà sản xuất" để mở biểu mẫu tạo hãng mới. Nút này chỉ hiện với tài khoản có quyền thêm nhà sản xuất.',
        placement: 'bottom',
      },
      {
        target: 'manufacturers-search',
        title: 'Ô tìm kiếm',
        content:
          'Gõ mã, tên hoặc quốc gia để lọc bảng, kết quả tự cập nhật sau khi bạn ngừng gõ. Khi đang lọc sẽ có nút "Bỏ lọc" ngay cạnh.',
      },
      {
        target: 'manufacturers-status-filter',
        title: 'Lọc theo trạng thái',
        content: 'Chọn một trạng thái để chỉ xem các hãng ở trạng thái đó, hoặc chọn "Mọi trạng thái" để xem tất cả.',
        placement: 'bottom',
      },
      {
        target: 'table-pagination',
        title: 'Phân trang',
        content:
          'Bảng liệt kê Mã, Tên nhà sản xuất, Quốc gia, Địa chỉ và Trạng thái, mỗi dòng có menu sửa, đổi trạng thái hoặc xoá theo quyền của bạn. Chuyển trang và chọn số dòng mỗi trang ở đây.',
        placement: 'top',
      },
    ],
  },
]
