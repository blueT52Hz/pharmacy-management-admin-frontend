import type { PageTour } from '@/features/guided-tour'

// Tour trang Vai trò & quyền, xếp theo thứ tự nhìn từ trên xuống. Bước chỉ có ở một số tài khoản
// (nút thêm vai trò) tự bị bỏ khi phần tử không hiển thị. Nhãn giao diện trích đúng như trong code.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/roles/'],
    title: 'Vai trò & quyền',
    steps: [
      {
        target: 'roles-header',
        title: 'Vai trò & quyền',
        content:
          'Trang này dùng để tạo vai trò và gán quyền theo từng nhóm chức năng. Mỗi người dùng được gán một vai trò và nhận các quyền của vai trò đó.',
      },
      {
        target: 'roles-add',
        title: 'Thêm vai trò',
        content:
          'Bấm "Thêm vai trò" để mở biểu mẫu tạo vai trò mới. Nút này chỉ hiện với tài khoản có quyền sửa vai trò và quyền.',
        placement: 'bottom',
      },
      {
        target: 'roles-name',
        title: 'Cột Vai trò',
        content:
          'Mỗi dòng là một vai trò, kèm Mã, Cấp độ, Số quyền và số Người dùng đang giữ vai trò đó. Cột "Loại" ghi "Hệ thống" cho các vai trò có sẵn của hệ thống.',
        placement: 'right',
      },
      {
        target: 'roles-permission-count',
        title: 'Số quyền',
        content:
          'Số quyền cho biết vai trò đang được cấp bao nhiêu quyền. Muốn xem hoặc đổi danh sách quyền, dùng nút ở cuối dòng.',
        placement: 'left',
      },
      {
        target: 'roles-row-actions',
        title: 'Xem, sửa quyền và xoá',
        content:
          'Nút đầu tiên mở danh sách quyền của vai trò: bạn sửa được nếu có quyền và vai trò thấp cấp hơn bạn, nếu không thì chỉ xem. Nút xoá chỉ có ở vai trò không phải của hệ thống và bị khoá khi bạn không đủ quyền; rê chuột vào để xem lý do.',
        placement: 'left',
      },
    ],
  },
]
