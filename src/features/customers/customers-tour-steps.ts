import type { PageTour } from '@/features/guided-tour'

// Tour trang Khách hàng, xếp từ trên xuống. Cột lọc trái chỉ hiện từ màn rộng (lg), nút "Khách hàng" (thêm mới)
// chỉ hiện với tài khoản có quyền thêm; bước thiếu phần tử tự bị bỏ.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/customers/'],
    title: 'Khách hàng',
    steps: [
      {
        target: 'customers-header',
        title: 'Khách hàng',
        content:
          'Trang này dùng để quản lý danh sách khách hàng: nhóm khách, địa chỉ nhận hàng và tổng giá trị đã mua.',
      },
      {
        target: 'customers-filters',
        title: 'Cột Bộ lọc',
        content:
          'Thu hẹp danh sách theo nhóm khách, ngày tạo, người tạo, loại khách hàng, giới tính, sinh nhật, ngày giao dịch cuối, tổng bán, khu vực giao hàng và trạng thái. Có thêm lọc Nợ hiện tại nếu tài khoản được xem công nợ. Bấm "Bỏ lọc" để xoá điều kiện, hoặc nút tròn ở mép phải để thu gọn cột này.',
        placement: 'right',
      },
      {
        target: 'customers-search',
        title: 'Tìm khách hàng',
        content:
          'Gõ mã, tên hoặc số điện thoại vào ô rồi nhấn Enter để tìm. Bấm dấu X trong ô để xoá từ khoá.',
      },
      {
        target: 'customers-add',
        title: 'Thêm khách hàng',
        content:
          'Bấm "Khách hàng" để mở biểu mẫu nhập khách mới. Nút này chỉ hiện với tài khoản có quyền thêm khách hàng.',
        placement: 'bottom',
      },
      {
        target: 'customers-export',
        title: 'Xuất file',
        content: 'Bấm "Xuất file" để tải về máy danh sách khách hàng đang lọc dưới dạng file CSV.',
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
        target: 'customers-table',
        title: 'Bảng khách hàng',
        content:
          'Mỗi dòng là một khách, dòng tổng ngay dưới tiêu đề cộng trên mọi khách khớp bộ lọc. Tick ô đầu dòng để chọn nhiều khách và làm thao tác hàng loạt. Bấm vào một dòng để xem chi tiết bên dưới: Thông tin, Địa chỉ nhận hàng và các tab lịch sử bán hàng, công nợ nếu bạn có quyền xem.',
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
