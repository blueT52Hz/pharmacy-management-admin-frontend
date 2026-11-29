import type { PageTour } from '@/features/guided-tour'

// Tour trang Nhật ký thao tác, xếp theo thứ tự nhìn từ trên xuống. Trang có hai chế độ bảng (nhật ký thật dùng
// "Tải thêm", chế độ cũ dùng phân trang số) nên bước của chế độ không hiển thị tự bị bỏ. Nhãn giao diện trích đúng như trong code.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/audit-logs/'],
    title: 'Nhật ký thao tác',
    steps: [
      {
        target: 'audit-logs-header',
        title: 'Nhật ký thao tác',
        content:
          'Trang này dùng để xem ai đã đổi gì, vào lúc nào. Tên đối tượng được lưu đúng như lúc thao tác xảy ra. Chỉ tài khoản có quyền xem nhật ký mới xem được nội dung.',
      },
      {
        target: 'audit-logs-scope-note',
        title: 'Phạm vi nhật ký',
        content:
          'Khung này nói rõ nhật ký ghi những gì, ví dụ biến động tồn kho không nằm ở đây mà ở sổ kho của từng lô. Với nhật ký thật, quản lý chi nhánh chỉ thấy dòng thuộc chi nhánh của mình.',
      },
      {
        target: 'audit-logs-search',
        title: 'Ô tìm kiếm',
        content:
          'Gõ từ khoá để tìm trong nhật ký. Ở nhật ký thật, ô này tìm theo mã chứng từ, đối tượng, lý do và gửi khi bạn bấm Enter hoặc rời ô; nếu chưa chọn ngày, hệ thống tự lấy 30 ngày gần nhất.',
      },
      {
        target: 'audit-logs-entity-filter',
        title: 'Lọc theo đối tượng',
        content:
          'Chọn loại đối tượng bị tác động để chỉ xem các thao tác liên quan. Chọn "Mọi đối tượng" để bỏ lọc.',
        placement: 'bottom',
      },
      {
        target: 'audit-logs-action-filter',
        title: 'Lọc theo hành động',
        content:
          'Chọn loại hành động để thu hẹp danh sách, hoặc "Mọi hành động" để xem tất cả. Khi đang lọc, nút "Bỏ lọc" hiện ra để xoá mọi điều kiện.',
        placement: 'bottom',
      },
      {
        target: 'audit-logs-refresh',
        title: 'Làm mới',
        content:
          'Nhật ký không tự tải lại khi bạn quay về tab. Bấm "Làm mới" để lấy lại trang đầu theo bộ lọc hiện tại.',
        placement: 'bottom',
      },
      {
        target: 'audit-logs-table',
        title: 'Bảng nhật ký',
        content:
          'Mỗi dòng cho biết thời điểm, người thực hiện, hành động, đối tượng, nội dung thay đổi và chi nhánh. Với nhật ký thật, bấm vào một dòng để mở "Chi tiết thao tác".',
        placement: 'top',
      },
      {
        target: 'audit-logs-load-more',
        title: 'Tải thêm',
        content:
          'Dưới bảng ghi số dòng đã hiện. Bấm "Tải thêm" để lấy tiếp các dòng cũ hơn cho đến khi hiện "Đã hết nhật ký".',
        placement: 'top',
      },
      {
        target: 'table-pagination',
        title: 'Phân trang',
        content: 'Ở chế độ phân trang số, chọn số dòng mỗi trang và chuyển trang tại đây.',
        placement: 'top',
      },
    ],
  },
]
