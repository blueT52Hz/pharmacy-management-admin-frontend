import type { PageTour } from '@/features/guided-tour'

// Tour trang Hàng hoá chi nhánh. Dùng lại các marker của Danh mục (cùng ProductsPageShell + DrugsTable) nhưng nội dung
// theo màn chi nhánh: không có "Tạo mới", tab "Đã xoá" và bước tạo hàng. Bước nào thiếu phần tử tự bị bỏ.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/branch-products/'],
    title: 'Hàng hoá chi nhánh',
    steps: [
      {
        target: 'products-header',
        title: 'Hàng hoá chi nhánh',
        content:
          'Trang này dùng để xem hàng đã từng có lô tại chi nhánh đang chọn, cùng tồn kho, giá vốn, giá nhập cuối và định mức tồn của chi nhánh. Chọn "Toàn chuỗi" để xem tồn cộng của cả chuỗi. Muốn thêm hoặc sửa hàng hoá thì vào trang Danh mục hàng hoá.',
      },
      {
        target: 'products-filters',
        title: 'Cột Bộ lọc',
        content:
          'Thu hẹp danh sách theo Nhóm hàng, Tồn kho, Nhà cung cấp, Loại hàng, Trạng thái hàng hóa và nhiều điều kiện khác. Bấm "Bỏ lọc" để xoá điều kiện, hoặc nút tròn ở mép phải để thu gọn cột này.',
        placement: 'right',
      },
      {
        target: 'products-search',
        title: 'Ô tìm kiếm',
        content:
          'Gõ mã hoặc tên hàng để tìm nhanh, danh sách tự lọc sau khi bạn ngừng gõ. Có thể kết hợp thêm điều kiện ở cột Bộ lọc bên trái.',
      },
      {
        target: 'products-export',
        title: 'Xuất file',
        content:
          'Bấm "Xuất file" để tải danh sách đang lọc về máy dưới dạng file CSV. Khi tick chọn một số dòng, khu vực này đổi thành các thao tác hàng loạt.',
        placement: 'bottom',
      },
      {
        target: 'table-view-options',
        title: 'Chọn cột hiển thị',
        content:
          'Bấm "Hiển thị" để bật hoặc tắt các cột như Giá vốn, Giá nhập cuối, Dự kiến hết hàng hay Định mức tồn. Trình duyệt sẽ nhớ lựa chọn của bạn cho lần sau.',
        placement: 'bottom',
      },
      {
        target: 'products-table',
        title: 'Bảng hàng hoá',
        content:
          'Mỗi dòng là một hàng hoá đã có lô tại chi nhánh, kể cả khi tồn bằng 0. Ở chế độ Toàn chuỗi, bấm mũi tên ở đầu dòng để xem tồn từng chi nhánh. Bấm vào một dòng để xem chi tiết ngay bên dưới.',
        placement: 'top',
      },
      {
        target: 'table-pagination',
        title: 'Phân trang',
        content: 'Chọn "Số dòng mỗi trang" và chuyển trang ở đây khi danh sách dài.',
        placement: 'top',
      },
    ],
  },
]
