import type { PageTour } from '@/features/guided-tour'

// Tour trang Nhóm hàng, xếp theo thứ tự nhìn từ trên xuống. Nhãn giao diện trích đúng như trong code.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/drug-categories/'],
    title: 'Nhóm hàng',
    steps: [
      {
        target: 'drug-categories-header',
        title: 'Nhóm hàng',
        content:
          'Trang này dùng để quản lý nhóm hàng dạng cây, nhiều cấp cha - con. Nhóm hàng được dùng để phân loại hàng hoá ở các trang khác.',
      },
      {
        target: 'drug-categories-add',
        title: 'Thêm nhóm hàng',
        content:
          'Bấm "Thêm nhóm hàng" để mở biểu mẫu tạo nhóm mới. Nút này chỉ hiện với tài khoản có quyền thêm nhóm hàng.',
        placement: 'bottom',
      },
      {
        target: 'drug-categories-search',
        title: 'Ô tìm kiếm',
        content: 'Gõ tên vào ô "Tìm nhóm hàng..." để lọc cây nhóm theo tên.',
      },
      {
        target: 'drug-categories-tree',
        title: 'Cây nhóm hàng',
        content:
          'Mỗi dòng là một nhóm kèm số hàng thuộc nhóm. Cuối dòng có nút dấu cộng để thêm nhóm con (tuỳ quyền) và menu thao tác khác cho nhóm đó.',
        placement: 'top',
      },
    ],
  },
]
