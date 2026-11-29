import type { PageTour } from '@/features/guided-tour'

// Tour trang Chi nhánh, xếp theo thứ tự nhìn từ trên xuống. Bước chỉ có ở một số tài khoản
// (nút thêm, menu thao tác dòng) tự bị bỏ khi phần tử không hiển thị. Nhãn giao diện trích đúng như trong code.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/branches/'],
    title: 'Chi nhánh',
    steps: [
      {
        target: 'branches-header',
        title: 'Chi nhánh',
        content:
          'Trang này dùng để xem danh sách nhà thuốc trong chuỗi, thông tin liên hệ và trạng thái hoạt động của từng chi nhánh.',
      },
      {
        target: 'branches-add',
        title: 'Thêm chi nhánh',
        content:
          'Bấm "Thêm chi nhánh" để mở biểu mẫu tạo chi nhánh mới. Nút này chỉ hiện với tài khoản có quyền tạo chi nhánh.',
        placement: 'bottom',
      },
      {
        target: 'branches-search',
        title: 'Ô tìm kiếm',
        content:
          'Gõ mã, tên hoặc số điện thoại, danh sách tự lọc sau khi bạn ngừng gõ. Mọi thay đổi bộ lọc đều đưa bảng về trang 1.',
      },
      {
        target: 'branches-status-filter',
        title: 'Lọc theo trạng thái',
        content:
          'Chọn "Đang hoạt động" hoặc "Ngừng hoạt động" để thu hẹp danh sách, hoặc "Mọi trạng thái" để xem tất cả. Khi đang lọc, nút "Bỏ lọc" hiện ra để xoá điều kiện.',
        placement: 'bottom',
      },
      {
        target: 'branches-row-actions',
        title: 'Thao tác trên từng chi nhánh',
        content:
          'Bấm nút ba chấm ở cuối dòng để Sửa thông tin, Ngừng hoạt động hoặc Kích hoạt chi nhánh, và Xoá. Các mục trong menu hiện theo quyền của bạn.',
        placement: 'left',
      },
      {
        target: 'table-pagination',
        title: 'Phân trang',
        content: 'Chọn số dòng mỗi trang và chuyển trang ở đây để duyệt hết danh sách.',
        placement: 'top',
      },
    ],
  },
]
