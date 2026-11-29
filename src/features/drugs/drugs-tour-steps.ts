import type { PageTour } from '@/features/guided-tour'

// Tour trang Danh mục hàng hoá, xếp theo thứ tự nhìn từ trên xuống. Bước chỉ có ở một số tài khoản/màn hình
// (tab Đã xoá, cột lọc trái) tự bị bỏ khi phần tử không hiển thị. Nhãn giao diện trích đúng như trong code.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/products/'],
    title: 'Danh mục hàng hoá',
    steps: [
      {
        target: 'products-header',
        title: 'Danh mục hàng hoá',
        content:
          'Trang này dùng để quản lý hàng hoá (gồm hàng thuốc) của cả chuỗi: tìm, thêm mới, sửa và xuất danh sách. Thông tin ở đây dùng chung cho mọi chi nhánh, chưa gồm số lượng tồn kho.',
      },
      {
        target: 'products-deleted-tab',
        title: 'Hàng hoá và Đã xoá',
        content:
          'Chuyển qua tab "Đã xoá" để xem những hàng đã bị xoá và khôi phục khi cần. Chỉ tài khoản có quyền xoá hàng mới thấy tab này.',
        placement: 'left',
      },
      {
        target: 'products-filters',
        title: 'Cột Bộ lọc',
        content:
          'Thu hẹp danh sách theo Nhóm hàng, Loại hàng, Dạng bào chế, Thuốc kê đơn, Quản lý theo lô, hạn sử dụng và Trạng thái hàng hóa. Khi bạn chưa chọn gì, danh sách chỉ hiện hàng đang kinh doanh. Bấm "Bỏ lọc" để xoá điều kiện, hoặc nút tròn ở mép phải để thu gọn cột này.',
        placement: 'right',
      },
      {
        target: 'products-search',
        title: 'Ô tìm kiếm',
        content:
          'Chọn tìm theo mã hoặc tên, số đăng ký, hoạt chất hay hãng sản xuất rồi gõ từ khoá, danh sách tự lọc sau khi bạn ngừng gõ. Cần tìm kỹ hơn thì dùng nút "Tìm nâng cao" nằm ngay bên phải ô này để kết hợp nhiều điều kiện.',
      },
      {
        target: 'products-add',
        title: 'Tạo mới',
        content:
          'Bấm "Tạo mới" rồi chọn Thuốc hoặc Hàng hóa, một biểu mẫu sẽ mở ra để bạn nhập thông tin. Hàng thuốc chọn thuốc có sẵn trong danh mục, thuốc chưa có thì thêm ở trang Danh sách thuốc trước. Nút này chỉ hiện với tài khoản có quyền thêm hàng.',
        placement: 'bottom',
      },
      {
        target: 'products-export',
        title: 'Xuất file',
        content:
          'Bấm "Xuất file" để tải danh sách đang lọc về máy dưới dạng file CSV. Nếu bạn tick chọn một số dòng, khu vực này đổi thành các thao tác hàng loạt như Xuất file, Nhập hàng, Đổi nhóm hàng, Ngừng kinh doanh hoặc Xoá.',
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
        target: 'products-table',
        title: 'Bảng hàng hoá',
        content:
          'Mỗi dòng là một hàng hoá. Tick ô đầu dòng để chọn nhiều hàng, bấm vào một dòng để xem chi tiết ngay bên dưới và sửa hàng hoá. Thông tin dược của thuốc tự thêm sửa ở trang Danh sách thuốc.',
        placement: 'top',
      },
      {
        target: 'table-pagination',
        title: 'Phân trang',
        content:
          'Chọn "Số dòng mỗi trang" và chuyển trang ở đây khi danh sách dài.',
        placement: 'top',
      },
    ],
  },
]
