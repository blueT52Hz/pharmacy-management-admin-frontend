import { z } from 'zod'

/**
 * Danh mục quyền TĨNH — nguồn sự thật duy nhất cho FE, mock và backend sau này.
 * Mã quyền dạng `module:action`. Backend phải seed đúng các mã này.
 */
export const PERMISSION_MODULES = [
  { key: 'drug', label: 'Thuốc' },
  { key: 'drug_category', label: 'Nhóm thuốc' },
  { key: 'price', label: 'Thiết lập giá' },
  { key: 'supplier', label: 'Nhà cung cấp' },
  { key: 'supplier_debt', label: 'Công nợ nhà cung cấp' },
  { key: 'customer', label: 'Khách hàng' },
  { key: 'customer_debt', label: 'Công nợ khách hàng' },
  { key: 'goods_receipt', label: 'Nhập kho' },
  { key: 'purchase_return', label: 'Trả hàng nhập' },
  { key: 'sales_order', label: 'Bán hàng & hoá đơn' },
  { key: 'stock', label: 'Tồn kho' },
  { key: 'stock_count', label: 'Kiểm kê' },
  { key: 'stock_transfer', label: 'Điều chuyển' },
  { key: 'internal_use', label: 'Xuất dùng nội bộ' },
  { key: 'disposal', label: 'Xuất hủy' },
  { key: 'report', label: 'Báo cáo' },
  { key: 'audit_log', label: 'Nhật ký thao tác' },
  { key: 'dqg', label: 'Liên thông Dược Quốc gia' },
  { key: 'branch', label: 'Chi nhánh' },
  { key: 'user', label: 'Người dùng' },
  { key: 'role', label: 'Vai trò & quyền' },
] as const
export type PermissionModule = (typeof PERMISSION_MODULES)[number]['key']

export const PERMISSIONS = [
  { code: 'drug:view', label: 'Xem thuốc' },
  { code: 'drug:create', label: 'Thêm thuốc' },
  { code: 'drug:update', label: 'Sửa thuốc' },
  { code: 'drug:delete', label: 'Xóa / ngừng kinh doanh hàng hóa' },
  { code: 'drug_category:view', label: 'Xem nhóm thuốc' },
  { code: 'drug_category:create', label: 'Thêm nhóm thuốc' },
  { code: 'drug_category:update', label: 'Sửa nhóm thuốc' },
  { code: 'drug_category:delete', label: 'Xoá nhóm thuốc' },
  { code: 'price:update', label: 'Sửa giá bán, tạo / sửa / xoá bảng giá' },
  { code: 'supplier:view', label: 'Xem nhà cung cấp' },
  { code: 'supplier:create', label: 'Thêm nhà cung cấp' },
  { code: 'supplier:update', label: 'Sửa nhà cung cấp' },
  { code: 'supplier:delete', label: 'Ngừng hoạt động / xoá nhà cung cấp' },
  { code: 'supplier_debt:view', label: 'Xem công nợ nhà cung cấp' },
  { code: 'supplier_debt:write', label: 'Thanh toán, điều chỉnh công nợ nhà cung cấp' },
  { code: 'customer:view', label: 'Xem khách hàng' },
  { code: 'customer:create', label: 'Thêm khách hàng' },
  { code: 'customer:update', label: 'Sửa khách hàng' },
  { code: 'customer:delete', label: 'Ngừng hoạt động / xoá khách hàng' },
  { code: 'customer_debt:view', label: 'Xem công nợ khách hàng' },
  { code: 'goods_receipt:view', label: 'Xem phiếu nhập' },
  { code: 'goods_receipt:write', label: 'Lập, sửa, xác nhận, huỷ phiếu nhập' },
  { code: 'purchase_return:view', label: 'Xem phiếu trả hàng nhập' },
  { code: 'purchase_return:write', label: 'Lập, sửa, hoàn thành, hủy phiếu trả hàng nhập' },
  { code: 'sales_order:view', label: 'Xem hoá đơn' },
  { code: 'sales_order:sell', label: 'Bán hàng, huỷ / trả hoá đơn' },
  { code: 'stock:view', label: 'Xem tồn kho' },
  { code: 'stock_count:view', label: 'Xem phiếu kiểm kê' },
  { code: 'stock_count:count', label: 'Tạo, đếm, huỷ phiếu kiểm kê' },
  { code: 'stock_count:complete', label: 'Hoàn tất kiểm kê (sinh điều chỉnh)' },
  { code: 'internal_use:view', label: 'Xem phiếu xuất dùng nội bộ' },
  { code: 'internal_use:create', label: 'Tạo, sửa, hủy phiếu tạm xuất dùng nội bộ; quản lý loại xuất' },
  { code: 'internal_use:complete', label: 'Hoàn thành / hủy phiếu xuất dùng nội bộ (trừ, hoàn tồn)' },
  { code: 'disposal:view', label: 'Xem phiếu xuất hủy' },
  { code: 'disposal:create', label: 'Tạo, sửa, hủy phiếu tạm xuất hủy' },
  { code: 'disposal:complete', label: 'Hoàn thành / hủy phiếu xuất hủy (trừ, hoàn tồn)' },
  { code: 'stock_transfer:view', label: 'Xem phiếu điều chuyển' },
  { code: 'stock_transfer:draft', label: 'Tạo, sửa nháp điều chuyển' },
  { code: 'stock_transfer:submit', label: 'Gửi duyệt điều chuyển' },
  { code: 'stock_transfer:approve', label: 'Duyệt, từ chối, huỷ điều chuyển' },
  { code: 'stock_transfer:receive', label: 'Nhận hàng điều chuyển' },
  { code: 'report:view', label: 'Xem báo cáo' },
  { code: 'audit_log:view', label: 'Xem nhật ký thao tác' },
  { code: 'dqg:view', label: 'Xem ghép mã & nhật ký liên thông' },
  { code: 'dqg:write', label: 'Ghép mã, gửi liên thông, xem payload' },
  { code: 'dqg:connect', label: 'Kết nối / huỷ kết nối tài khoản CSDL Dược' },
  { code: 'branch:access_all', label: 'Truy cập mọi chi nhánh' },
  { code: 'user:view', label: 'Xem người dùng' },
  { code: 'user:create', label: 'Thêm người dùng' },
  { code: 'user:update', label: 'Sửa, khoá / mở khoá người dùng' },
  { code: 'user:delete', label: 'Xoá người dùng' },
  { code: 'role:view', label: 'Xem vai trò' },
  { code: 'role:create', label: 'Thêm vai trò' },
  { code: 'role:update', label: 'Sửa vai trò & gán quyền' },
  { code: 'role:delete', label: 'Xoá vai trò' },
] as const satisfies readonly { code: `${PermissionModule}:${string}`; label: string }[]

export type PermissionCode = (typeof PERMISSIONS)[number]['code']

export const PERMISSION_CODES = PERMISSIONS.map((p) => p.code) as [
  PermissionCode,
  ...PermissionCode[],
]

export const permissionCodeSchema = z.enum(PERMISSION_CODES)

export const permissionModuleOf = (code: PermissionCode) =>
  code.split(':')[0] as PermissionModule
