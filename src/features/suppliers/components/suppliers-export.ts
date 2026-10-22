import type { SupplierListItem } from '@/api/contract'
import { isSupplierFieldMissing } from '@/api/contract/be-missing-fields'
import { downloadCsv } from '@/lib/download-csv'
import { illustrativeDebt, illustrativeGroupName, illustrativePurchase } from './supplier-be-display'

/**
 * "Xuất file" danh sách NCC theo bộ lọc hiện tại — đủ cột; cột Nợ chỉ khi có quyền xem công nợ.
 * Chế độ BE: cột BE chưa có (nhóm, tên công ty, Tổng mua/Nợ khi chưa có phiếu BE) ghi giá trị minh hoạ + hậu tố " (minh hoạ)".
 */
export function downloadSuppliersCsv(rows: SupplierListItem[], showDebt: boolean) {
  const debt = <T,>(v: T): T[] => (showDebt ? [v] : [])
  const mark = (label: string, field: Parameters<typeof isSupplierFieldMissing>[0]) =>
    isSupplierFieldMissing(field) ? `${label} (minh hoạ)` : label
  const groupMissing = isSupplierFieldMissing('groupName')
  const purchaseMissing = isSupplierFieldMissing('totalPurchase')
  const debtMissing = isSupplierFieldMissing('currentDebt')
  downloadCsv(
    'DanhSachNhaCungCap',
    ['Mã nhà cung cấp', 'Tên nhà cung cấp', 'Điện thoại', 'Email', 'Địa chỉ', 'Người liên hệ', mark('Nhóm nhà cung cấp', 'groupName'), mark('Tên công ty', 'companyName'), 'Mã số thuế', ...debt(mark('Nợ cần trả hiện tại', 'currentDebt')), mark('Tổng mua', 'totalPurchase'), 'Trạng thái'],
    rows.map((s) => [
      s.code, s.name, s.phone, s.email, s.address, s.contactPerson,
      // Nhóm BE chưa có: tên nhóm minh hoạ (cùng giá trị với màn hình); tên công ty BE chưa có: để trống.
      groupMissing ? illustrativeGroupName(s.id) : s.groupName ?? '',
      isSupplierFieldMissing('companyName') ? '' : s.companyName,
      s.taxCode,
      ...debt(Math.round(debtMissing ? illustrativeDebt(s.id) : s.currentDebt)),
      Math.round(purchaseMissing ? illustrativePurchase(s.id) : s.totalPurchase),
      s.isActive ? 'Đang hoạt động' : 'Ngừng hoạt động',
    ])
  )
}
