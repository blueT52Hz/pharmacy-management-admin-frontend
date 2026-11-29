import type { PageTour } from '@/features/guided-tour'

// Tour trang Người dùng, xếp theo thứ tự nhìn từ trên xuống. Bước chỉ có ở một số tài khoản
// (nút thêm, tab Đã xoá, menu thao tác dòng) tự bị bỏ khi phần tử không hiển thị. Nhãn giao diện trích đúng như trong code.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/users/'],
    title: 'Người dùng',
    steps: [
      {
        target: 'users-header',
        title: 'Người dùng',
        content:
          'Trang này dùng để quản lý tài khoản nhân viên: vai trò và chi nhánh được làm việc của từng người. Danh sách chỉ gồm những tài khoản bạn được phép quản lý.',
      },
      {
        target: 'users-add',
        title: 'Thêm người dùng',
        content:
          'Bấm "Thêm người dùng" để mở biểu mẫu tạo tài khoản mới. Nút này chỉ hiện với tài khoản có quyền tạo người dùng.',
        placement: 'bottom',
      },
      {
        target: 'users-deleted-tab',
        title: 'Người dùng và Đã xoá',
        content:
          'Chuyển qua tab "Đã xoá" để xem những tài khoản đã bị xoá và khôi phục khi cần. Chỉ tài khoản có quyền xoá người dùng mới thấy hai tab này.',
        placement: 'bottom',
      },
      {
        target: 'users-search',
        title: 'Ô tìm kiếm',
        content:
          'Gõ tên, số điện thoại hoặc email, danh sách tự lọc sau khi bạn ngừng gõ. Mọi thay đổi bộ lọc đều đưa bảng về trang 1.',
      },
      {
        target: 'users-role-filter',
        title: 'Lọc theo vai trò',
        content:
          'Chọn một vai trò để chỉ xem những người giữ vai trò đó, hoặc "Tất cả vai trò" để bỏ lọc.',
        placement: 'bottom',
      },
      {
        target: 'users-status-filter',
        title: 'Lọc theo trạng thái',
        content:
          'Chọn trạng thái tài khoản để thu hẹp danh sách, hoặc "Mọi trạng thái" để xem tất cả. Khi đang lọc, nút "Bỏ lọc" hiện ra để xoá mọi điều kiện.',
        placement: 'bottom',
      },
      {
        target: 'users-row-actions',
        title: 'Thao tác trên từng người',
        content:
          'Bấm nút ba chấm ở cuối dòng để mở menu: Sửa, Khoá tài khoản hoặc Mở khoá, Đặt lại mật khẩu và Xoá. Menu chỉ hiện với người bạn được phép quản lý và tuỳ quyền của bạn.',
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
