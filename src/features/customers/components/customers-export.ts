import { CUSTOMER_GENDER_LABELS, CUSTOMER_TYPE_LABELS, type CustomerListItem } from '@/api/contract'
import { downloadCsv } from '@/lib/download-csv'
import { birthdayText, dateOnly } from '../lib/customer-display'

/** "Xuất file" danh sách KH theo bộ lọc hiện tại. */
export function downloadCustomersCsv(rows: CustomerListItem[]) {
  downloadCsv(
    'DanhSachKhachHang',
    [
      'Mã khách hàng', 'Tên khách hàng', 'Điện thoại', 'Email', 'Giới tính', 'Ngày sinh', 'Loại khách hàng',
      'Nhóm khách hàng', 'Địa chỉ', 'Phường/Xã', 'Khu vực', 'Mã số thuế', 'Tổng bán',
      'Tổng bán trừ trả hàng', 'Ngày tạo', 'Trạng thái',
    ],
    rows.map((c) => [
      c.code, c.name, c.phone, c.email, c.gender ? CUSTOMER_GENDER_LABELS[c.gender] : '', birthdayText(c.birthday),
      CUSTOMER_TYPE_LABELS[c.type], c.groupName ?? '', c.address, c.ward, c.province, c.taxCode,
      Math.round(c.totalSales), Math.round(c.totalSalesNet),
      dateOnly(c.createdAt), c.isActive ? 'Đang hoạt động' : 'Ngừng hoạt động',
    ])
  )
}
