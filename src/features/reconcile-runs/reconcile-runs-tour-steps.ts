import type { PageTour } from '@/features/guided-tour'

// Tour trang Đối soát doanh thu (chỉ tài khoản có quyền đối soát mới vào được). Bước tự bị bỏ khi phần tử không có trên trang.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/reconcile-runs/'],
    title: 'Đối soát doanh thu',
    steps: [
      {
        target: 'reconcile-header',
        title: 'Đối soát doanh thu',
        content:
          'Trang này dùng để kiểm tra sổ tổng hợp doanh thu có khớp với hoá đơn gốc không. Bạn xem lịch sử các lần đối soát và có thể chạy thêm một lần thủ công.',
      },
      {
        target: 'reconcile-info',
        title: 'Cách hệ thống đối soát',
        content:
          'Hệ thống tự đối soát mỗi đêm. Lần chạy có chỗ lệch vẫn hiện "Thành công" vì đã được tự sửa, các dòng đó được tô vàng để bạn kiểm tra lại.',
      },
      {
        target: 'reconcile-run-now',
        title: 'Chạy đối soát ngay',
        content:
          'Chọn "Từ ngày" và "Đến ngày" (chỉ tới hôm qua) rồi bấm "Chạy đối soát". Việc này có thể mất vài giây tới vài chục giây, đừng tắt trang khi đang chạy.',
        placement: 'bottom',
      },
      {
        target: 'reconcile-filters',
        title: 'Lọc lịch sử',
        content:
          'Lọc các lần đối soát theo trạng thái, hoặc chỉ xem những lần có lệch hay không lệch.',
        placement: 'bottom',
      },
      {
        target: 'reconcile-table',
        title: 'Lịch sử các lần đối soát',
        content:
          'Mỗi dòng là một lần chạy, gồm thời điểm bắt đầu, cách chạy, khoảng ngày, trạng thái, số chỗ lệch và thời gian chạy. Bấm vào một dòng để mở chi tiết các chỗ lệch.',
        placement: 'top',
      },
      {
        target: 'reconcile-pagination',
        title: 'Phân trang',
        content: 'Bấm "Trước" hoặc "Sau" để chuyển trang khi có nhiều lần đối soát.',
        placement: 'top',
      },
    ],
  },
]
