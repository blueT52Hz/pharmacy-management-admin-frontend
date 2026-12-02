import type { PageTour } from '@/features/guided-tour'

// Tour màn Bán hàng (POS). Bước chỉ có ở một số chế độ (lưới hàng chỉ ở Bán thường, Đơn chờ thu chỉ khi chạy
// với dữ liệu thật) tự bị bỏ khi phần tử không hiển thị. Phím tắt trích đúng như trong màn bán (F3, F4, F8, F9).
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/pos/'],
    title: 'Bán hàng tại quầy',
    steps: [
      {
        target: 'pos-search',
        title: 'Bán hàng tại quầy',
        content:
          'Màn này dùng để lập hoá đơn bán cho khách. Bắt đầu ở ô "Tìm hàng hóa (F3)": gõ tên hoặc mã hàng, hoặc quét mã vạch, rồi chọn hàng trong danh sách gợi ý (Enter để thêm dòng đang chọn). Hai nút bên phải mở "Tìm thuốc bằng câu hỏi" và "Trợ lý hỏi đáp thuốc". Ở Bán nhanh ô này nằm trên thanh xanh; ở Bán thường nó nằm đầu cột phải, ngay trên lưới hàng.',
        placement: 'bottom',
      },
      {
        target: 'pos-invoice-tabs',
        title: 'Các tab hoá đơn',
        content:
          'Mỗi tab "Hóa đơn" là một khách đang mua, bấm tab để chuyển qua lại và bấm nút "+" để mở thêm hoá đơn mới. Đóng một tab còn hàng chưa thanh toán sẽ có hộp hỏi lại, vì thông tin đã nhập sẽ mất.',
        placement: 'bottom',
      },
      {
        target: 'pos-pending-orders',
        title: 'Đơn chờ thu',
        content:
          'Bấm nút này để mở danh sách đơn đã lập nhưng chưa thu tiền, mỗi người tối đa 3 đơn. Đơn chưa thu sau 30 phút kể từ lúc lập sẽ tự huỷ và nhả hàng. Nút chỉ có khi hệ thống chạy với dữ liệu thật.',
        placement: 'bottom',
      },
      {
        target: 'pos-cart',
        title: 'Hoá đơn đang mở',
        content:
          'Các hàng bạn chọn nằm ở đây, hàng thêm sau nằm trên cùng. Trên mỗi dòng bạn đổi đơn vị (ĐVT), số lượng, xem đơn giá và thành tiền; thuốc kê đơn hoặc kiểm soát có nhãn riêng. Ô "Ghi chú đơn hàng" ở đáy cột dùng để ghi chú cho cả hoá đơn.',
        placement: 'right',
      },
      {
        target: 'pos-customer',
        title: 'Chọn khách hàng',
        content:
          'Gõ vào ô "Tìm khách hàng (F4)" để chọn khách đã có, hoặc bấm nút "+" để thêm khách mới ngay tại đây. Không chọn thì hoá đơn tính cho khách lẻ. Ở Bán thường ô này nằm đầu hoá đơn (cột trái), ở Bán nhanh nằm trong khung thanh toán (cột phải).',
        placement: 'bottom',
      },
      {
        target: 'pos-product-grid',
        title: 'Lưới hàng (Bán thường)',
        content:
          'Ở chế độ Bán thường, bấm vào một hàng trong lưới để thêm vào hoá đơn. Các nút phía trên lưới đổi giữa dạng lưới và danh sách, lọc theo nhóm hàng, hoặc ẩn và hiện ảnh. Dùng số trang bên dưới để xem tiếp.',
        placement: 'left',
      },
      {
        target: 'pos-pay-button',
        title: 'Thanh toán',
        content:
          'Bấm "Thanh toán" (F9) để chốt hoá đơn. Ở Bán nhanh, nhập "Khách thanh toán" (F8) và chọn hình thức thanh toán ngay ở cột phải; ở Bán thường, nút này mở ngăn kéo thanh toán. Thuốc kê đơn hoặc kiểm soát cần dược sĩ xác nhận trước khi thu tiền.',
        placement: 'top',
      },
      {
        target: 'pos-mode-bar',
        title: 'Bán nhanh và Bán thường',
        content:
          'Chuyển chế độ ở đây. Bán nhanh: hoá đơn bên trái, khung thanh toán bên phải. Bán thường: thêm lưới hàng để chọn bằng chuột, thanh toán mở ra khi bấm nút.',
        placement: 'top',
      },
    ],
  },
]
