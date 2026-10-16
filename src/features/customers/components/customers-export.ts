import { CUSTOMER_GENDER_LABELS, CUSTOMER_TYPE_LABELS, type CustomerListItem } from '@/api/contract'
import { downloadCsv } from '@/lib/download-csv'
import { birthdayText, dateOnly } from '../lib/customer-display'

/**
 * "Xuất file" danh sách KH theo bộ lọc hiện tại; cột Nợ chỉ khi có quyền xem công nợ,
 * cột Chi nhánh chỉ khi bật "Quản lý KH theo chi nhánh".
 */
export function downloadCustomersCsv(rows: CustomerListItem[], showDebt: boolean, showBranch: boolean) {
  const debt = <T,>(v: T): T[] => (showDebt ? [v] : [])
  const branch = <T,>(v: T): T[] => (showBranch ? [v] : [])
  downloadCsv(
    'DanhSachKhachHang',
    [
      'Mã khách hàng', ...branch('Chi nhánh'), 'Tên khách hàng', 'Điện thoại', 'Email', 'Giới tính', 'Ngày sinh', 'Loại khách hàng',
      'Nhóm khách hàng', 'Địa chỉ', 'Phường/Xã', 'Khu vực', 'Mã số thuế', ...debt('Nợ hiện tại'), 'Tổng bán',
      'Tổng bán trừ trả hàng', 'Ngày tạo', 'Trạng thái',
    ],
    rows.map((c) => [
      c.code, ...branch(c.branchName), c.name, c.phone, c.email, c.gender ? CUSTOMER_GENDER_LABELS[c.gender] : '', birthdayText(c.birthday),
      CUSTOMER_TYPE_LABELS[c.type], c.groupName ?? '', c.address, c.ward, c.province, c.taxCode,
      ...debt(Math.round(c.currentDebt)), Math.round(c.totalSales), Math.round(c.totalSalesNet),
      dateOnly(c.createdAt), c.isActive ? 'Đang hoạt động' : 'Ngừng hoạt động',
    ])
  )
}
