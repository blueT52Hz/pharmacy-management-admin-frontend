import type { PageTour } from '@/features/guided-tour'

// Tour trang Nhà cung cấp, xếp theo thứ tự nhìn từ trên xuống. Nhãn giao diện trích đúng như trong code.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/suppliers/'],
    title: 'Nhà cung cấp',
    steps: [
      {
        target: 'suppliers-header',
        title: 'Nhà cung cấp',
        content:
          'Trang này dùng để quản lý danh sách nhà cung cấp, nhóm nhà cung cấp và tổng giá trị nhập hàng. Bấm vào một dòng để xem chi tiết ngay bên dưới.',
      },
      {
        target: 'suppliers-filters',
        title: 'Cột Bộ lọc',
        content:
          'Lọc theo Nhóm nhà cung cấp, Trạng thái (Tất cả, Đang hoạt động, Ngừng hoạt động) và khoảng Nợ hiện tại. Mục "Tổng mua" theo giá trị và thời gian chỉ hiện với tài khoản được xem giá nhập. Bấm "Bỏ lọc" để xoá điều kiện.',
        placement: 'right',
      },
      {
        target: 'suppliers-search',
        title: 'Ô tìm kiếm',
        content:
          'Gõ mã, tên hoặc số điện thoại rồi nhấn Enter để tìm. Nút bộ lọc nhỏ trong ô mở phần tìm nâng cao, cho phép tìm thêm theo ghi chú.',
      },
      {
        target: 'suppliers-add',
        title: 'Thêm nhà cung cấp',
        content:
          'Bấm "Nhà cung cấp" để mở biểu mẫu nhập nhà cung cấp mới. Nút này chỉ hiện với tài khoản có quyền thêm nhà cung cấp.',
        placement: 'bottom',
      },
      {
        target: 'suppliers-export',
        title: 'Xuất file',
        content:
          'Bấm "Xuất file" để tải về máy toàn bộ danh sách đang lọc. Khi bạn tick chọn một số dòng, bên cạnh ô tìm sẽ xuất hiện thanh thao tác hàng loạt như Đổi nhóm, Ngừng hoạt động hoặc Xoá (tuỳ quyền).',
        placement: 'bottom',
      },
      {
        target: 'table-view-options',
        title: 'Chọn cột hiển thị',
        content:
          'Bấm "Hiển thị" để bật hoặc tắt các cột trong bảng. Trình duyệt sẽ nhớ lựa chọn của bạn cho lần sau.',
        placement: 'bottom',
      },
      {
        target: 'suppliers-table',
        title: 'Bảng nhà cung cấp',
        content:
          'Bấm tiêu đề cột có mũi tên để sắp xếp. Bấm vào một dòng để mở phần chi tiết gồm tab "Thông tin", "Lịch sử nhập hàng" và "Nợ cần trả nhà cung cấp" (hai tab sau hiện theo quyền).',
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
