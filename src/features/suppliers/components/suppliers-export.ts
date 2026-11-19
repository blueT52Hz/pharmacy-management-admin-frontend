import type { SupplierListItem } from '@/api/contract'
import { downloadCsv } from '@/lib/download-csv'

/** "Xuất file" danh sách NCC theo bộ lọc hiện tại — đủ cột; cột Nợ chỉ khi có quyền xem công nợ. */
export function downloadSuppliersCsv(rows: SupplierListItem[], showDebt: boolean, showPurchase = true) {
  const debt = <T,>(v: T): T[] => (showDebt ? [v] : [])
  // Không có quyền xem giá nhập: totalPurchase = null ở BE (K8) → bỏ cột Tổng mua.
  const purchase = <T,>(v: T): T[] => (showPurchase ? [v] : [])
  downloadCsv(
    'DanhSachNhaCungCap',
    ['Mã nhà cung cấp', 'Tên nhà cung cấp', 'Điện thoại', 'Email', 'Địa chỉ', 'Người liên hệ', 'Nhóm nhà cung cấp', 'Tên công ty', 'Mã số thuế', ...debt('Nợ cần trả hiện tại'), ...purchase('Tổng mua'), 'Trạng thái'],
    rows.map((s) => [
      s.code, s.name, s.phone, s.email, s.address, s.contactPerson,
      s.groupName ?? '', s.companyName, s.taxCode,
      ...debt(Math.round(s.currentDebt)),
      ...purchase(Math.round(s.totalPurchase)),
      s.isActive ? 'Đang hoạt động' : 'Ngừng hoạt động',
    ])
  )
}
