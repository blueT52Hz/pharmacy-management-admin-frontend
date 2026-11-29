import type { PageTour } from '@/features/guided-tour'

// Tour trang Đơn vị tính, xếp theo thứ tự nhìn từ trên xuống. Nhãn giao diện trích đúng như trong code.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/units/'],
    title: 'Đơn vị tính',
    steps: [
      {
        target: 'units-header',
        title: 'Đơn vị tính',
        content:
          'Trang này dùng để quản lý các đơn vị bán và quy đổi của hàng hoá như viên, vỉ, hộp. Đơn vị tính được chọn khi bạn khai báo hàng hoá.',
      },
      {
        target: 'units-add',
        title: 'Thêm đơn vị',
        content:
          'Bấm "Thêm đơn vị" để mở biểu mẫu tạo đơn vị tính mới. Nút này chỉ hiện với tài khoản có quyền thêm đơn vị.',
        placement: 'bottom',
      },
      {
        target: 'units-search',
        title: 'Ô tìm kiếm',
        content:
          'Gõ mã hoặc tên đơn vị để lọc bảng, kết quả tự cập nhật sau khi bạn ngừng gõ. Khi đang lọc sẽ có nút "Bỏ lọc" ngay cạnh.',
      },
      {
        target: 'table-pagination',
        title: 'Phân trang',
        content:
          'Bảng liệt kê Mã, Tên đơn vị và Ghi chú, mỗi dòng có menu để sửa hoặc xoá theo quyền của bạn. Chuyển trang và chọn số dòng mỗi trang ở đây.',
        placement: 'top',
      },
    ],
  },
]
