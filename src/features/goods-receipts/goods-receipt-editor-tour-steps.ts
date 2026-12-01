import type { PageTour } from '@/features/guided-tour'

// Tour màn lập/xem phiếu nhập hàng, dùng chung cho /new và /$id vì giao diện giống nhau. Phiếu đã hoàn thành
// hoặc tài khoản không có quyền lập phiếu chỉ để xem: ô tìm hàng, tiền trả NCC và các nút lưu/hoàn thành không có,
// nên các bước đó tự bị bỏ khi phần tử không hiển thị. Phím tắt F4 và F8 trích đúng như trong panel bên phải.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/goods-receipts/new', '/_authenticated/goods-receipts/$id'],
    title: 'Lập phiếu nhập hàng',
    steps: [
      {
        target: 'goods-receipt-editor-title',
        title: 'Phiếu nhập hàng',
        content:
          'Màn này dùng để nhập hàng từ nhà cung cấp vào kho: chọn hàng, nhập số lượng, đơn giá rồi hoàn thành phiếu. Mũi tên bên trái tiêu đề đưa bạn về danh sách phiếu.',
        placement: 'bottom',
      },
      {
        target: 'goods-receipt-editor-toolbar',
        title: 'Thêm hàng vào phiếu',
        content:
          'Gõ vào ô "Tìm hàng hóa theo mã, tên, barcode, số đăng ký (F3)" để thêm hàng vào phiếu. Cùng thanh này còn có nút chọn hàng từ danh sách và nút nhập Excel (file mẫu có cột Mã hàng, ĐVT, Số lô, Ngày sản xuất, Hạn dùng, Số lượng, Đơn giá, Giảm giá, Ghi chú; mỗi dòng là một lô; Số lô, Ngày sản xuất, Hạn dùng, ĐVT và Ghi chú có thể bỏ trống, dòng thiếu Số lô / Ngày SX / Hạn dùng vẫn vào phiếu để bạn bổ sung trước khi Lưu/Hoàn thành; ngày đã ghi thì phải đúng dạng dd/MM/yyyy). Ở cuối thanh là tổng số lượng trong phiếu.',
        placement: 'bottom',
      },
      {
        target: 'goods-receipt-editor-table',
        title: 'Bảng hàng trong phiếu',
        content:
          'Mỗi dòng là một mặt hàng với ĐVT, Số lượng, Đơn giá, Giảm giá và Thành tiền. Hàng quản lý theo lô sẽ có thêm dòng để nhập lô và hạn sử dụng, và số lượng khi đó bằng tổng các lô.',
        placement: 'top',
      },
      {
        target: 'goods-receipt-editor-panel',
        title: 'Thông tin phiếu',
        content:
          'Cột bên phải ghi người nhập, ngày nhập, nhà cung cấp, số hóa đơn đầu vào, giảm giá, cần trả nhà cung cấp và ghi chú. Mã phiếu do hệ thống tự cấp khi lưu.',
        placement: 'left',
      },
      {
        target: 'goods-receipt-editor-supplier',
        title: 'Chọn nhà cung cấp',
        content:
          'Bấm vào ô hoặc nhấn F4 để tìm và chọn nhà cung cấp. Nút "+" bên cạnh dùng để thêm nhà cung cấp mới và chỉ hiện với tài khoản có quyền thêm.',
        placement: 'left',
      },
      {
        target: 'goods-receipt-editor-payment',
        title: 'Tiền trả nhà cung cấp',
        content:
          'Nhập số tiền trả ngay cho nhà cung cấp (F8), chọn hình thức trả; phần chưa trả được tính vào công nợ. Ô này chỉ hiện khi phiếu đã có hàng.',
        placement: 'left',
      },
      {
        target: 'goods-receipt-editor-actions',
        title: 'Lưu tạm và Hoàn thành',
        content:
          '"Lưu tạm" giữ phiếu ở trạng thái Phiếu tạm để sửa tiếp sau. "Hoàn thành" chốt phiếu, cộng hàng vào tồn kho theo lô và không sửa được dòng hàng nữa. Phiếu tạm đã lưu còn có nút "Huỷ phiếu".',
        placement: 'top',
      },
    ],
  },
]
