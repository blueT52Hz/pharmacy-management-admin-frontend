import type { PageTour } from '@/features/guided-tour'

// Tour trang Danh mục hàng hoá. Bước chỉ có ở một số tài khoản/màn hình (tab Đã xoá, cột lọc trái)
// tự bị bỏ khi phần tử không hiển thị.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/products/'],
    title: 'Danh mục hàng hoá',
    steps: [
      {
        target: 'products-header',
        title: 'Danh mục hàng hoá',
        content:
          'Trang này dùng để quản lý thông tin thuốc và hàng hoá của cả chuỗi: tìm, thêm mới, sửa và xuất danh sách. Thông tin ở đây dùng chung cho mọi chi nhánh, chưa gồm số lượng tồn kho.',
      },
      {
        target: 'products-deleted-tab',
        title: 'Hàng hoá và Đã xoá',
        content:
          'Chuyển qua tab "Đã xoá" để xem những hàng đã bị xoá và khôi phục khi cần. Chỉ tài khoản có quyền xoá hàng mới thấy tab này.',
      },
      {
        target: 'products-filters',
        title: 'Cột bộ lọc',
        content:
          'Thu hẹp danh sách theo nhóm hàng, loại hàng, dạng bào chế, thuốc kê đơn, quản lý theo lô và trạng thái. Mặc định chỉ hiện hàng đang kinh doanh. Bấm "Bỏ lọc" để xoá hết điều kiện, hoặc nút tròn bên mép phải để thu gọn cột này.',
        placement: 'right',
      },
      {
        target: 'products-search',
        title: 'Ô tìm kiếm',
        content:
          'Chọn tìm theo mã hoặc tên, số đăng ký, hoạt chất hay hãng sản xuất rồi gõ từ khoá, danh sách tự lọc sau khi bạn ngừng gõ. Cần tìm kỹ hơn thì dùng nút "Tìm nâng cao" bên cạnh để kết hợp nhiều điều kiện.',
      },
      {
        target: 'products-add',
        title: 'Tạo mới',
        content:
          'Bấm "Tạo mới" rồi chọn Thuốc hoặc Hàng hóa, một biểu mẫu sẽ mở ra để bạn nhập thông tin. Nút này chỉ hiện với tài khoản có quyền thêm hàng.',
        placement: 'left',
      },
      {
        target: 'products-export',
        title: 'Xuất file',
        content:
          'Tải danh sách đang lọc về máy dưới dạng file CSV. Nếu bạn tick chọn một số dòng, thanh này đổi thành các thao tác hàng loạt như xuất file, nhập hàng, đổi nhóm hàng, ngừng kinh doanh hoặc xoá.',
        placement: 'left',
      },
      {
        target: 'products-table',
        title: 'Bảng hàng hoá',
        content:
          'Mỗi dòng là một hàng hoá. Tick ô đầu dòng để chọn nhiều hàng, bấm vào một dòng để xem chi tiết ngay bên dưới và sửa thông tin.',
        placement: 'top',
      },
      {
        target: 'table-view-options',
        title: 'Chọn cột hiển thị',
        content:
          'Bấm "Hiển thị" để bật hoặc tắt các cột như giá vốn, nhóm hàng, loại hàng. Trình duyệt sẽ nhớ lựa chọn của bạn cho lần sau.',
        placement: 'left',
      },
      {
        target: 'table-pagination',
        title: 'Phân trang',
        content:
          'Chọn số dòng mỗi trang và chuyển trang ở đây khi danh sách dài.',
        placement: 'top',
      },
    ],
  },
]
