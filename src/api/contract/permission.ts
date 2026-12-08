import { z } from 'zod'

/**
 * Danh mục quyền — BẢN SAO của `PERMISSION_CATALOG` ở backend
 * (`src/modules/feature-auth/permission/permission.constant.ts`). BE là nguồn chuẩn:
 * cần quyền mới thì thêm ở BE trước, chạy `npm run seed:permissions`, rồi chép sang đây.
 * Mã dạng `module:action`, module kebab-case.
 */
export const PERMISSION_MODULES = [
  { key: 'branch', label: 'Chi nhánh' },
  { key: 'permission', label: 'Vai trò & phân quyền' },
  { key: 'user', label: 'Người dùng' },
  { key: 'category', label: 'Nhóm sản phẩm' },
  { key: 'manufacturer', label: 'Hãng sản xuất' },
  { key: 'unit', label: 'Đơn vị tính' },
  { key: 'product', label: 'Sản phẩm' },
  { key: 'drug', label: 'Danh mục thuốc CSDL Dược' },
  { key: 'price-book', label: 'Thiết lập giá' },
  { key: 'supplier', label: 'Nhà cung cấp' },
  { key: 'supplier-debt', label: 'Công nợ nhà cung cấp' },
  { key: 'customer', label: 'Khách hàng' },
  { key: 'customer-debt', label: 'Công nợ khách hàng' },
  { key: 'health-record', label: 'Bệnh sử khách hàng' },
  { key: 'goods-receipt', label: 'Nhập kho' },
  { key: 'stock', label: 'Tồn kho' },
  { key: 'branch-product', label: 'Ngưỡng tồn theo chi nhánh' },
  { key: 'stock-batch', label: 'Lô hàng' },
  { key: 'stock-adjustment', label: 'Kiểm kê, xuất huỷ, xuất dùng, trả NCC' },
  { key: 'internal-use-type', label: 'Loại xuất dùng nội bộ' },
  { key: 'transfer', label: 'Điều chuyển' },
  { key: 'order', label: 'Bán hàng & hoá đơn' },
  { key: 'interaction-note', label: 'Ghi chú danh mục tương tác thuốc' },
  { key: 'report', label: 'Báo cáo' },
  { key: 'assistant-usage', label: 'Thống kê chatbot' },
  { key: 'ocr-usage', label: 'Thống kê OCR' },
  { key: 'audit-log', label: 'Nhật ký thao tác' },
  { key: 'security-event', label: 'Sự kiện bảo mật' },
  { key: 'dqg', label: 'Liên thông Dược Quốc gia' },
  { key: 'system-setting', label: 'Cấu hình hệ thống' },
] as const
export type PermissionModule = (typeof PERMISSION_MODULES)[number]['key']

export const PERMISSIONS = [
  { code: 'branch:read', label: 'Xem chi nhánh' },
  { code: 'branch:create', label: 'Tạo chi nhánh' },
  { code: 'branch:update', label: 'Sửa chi nhánh' },
  { code: 'branch:delete', label: 'Xoá chi nhánh' },
  { code: 'permission:read', label: 'Xem ma trận phân quyền' },
  { code: 'permission:update', label: 'Sửa ma trận phân quyền' },
  { code: 'user:role:update', label: 'Đổi vai trò người dùng' },
  { code: 'user:read', label: 'Xem danh sách người dùng' },
  { code: 'user:create', label: 'Tạo người dùng' },
  { code: 'user:update', label: 'Sửa người dùng' },
  { code: 'user:delete', label: 'Xoá người dùng' },
  { code: 'category:read', label: 'Xem nhóm sản phẩm' },
  { code: 'category:create', label: 'Tạo nhóm sản phẩm' },
  { code: 'category:update', label: 'Sửa nhóm sản phẩm' },
  { code: 'category:delete', label: 'Xoá nhóm sản phẩm' },
  { code: 'manufacturer:read', label: 'Xem hãng sản xuất' },
  { code: 'manufacturer:create', label: 'Tạo hãng sản xuất' },
  { code: 'manufacturer:update', label: 'Sửa hãng sản xuất' },
  { code: 'manufacturer:delete', label: 'Xoá hãng sản xuất' },
  { code: 'unit:read', label: 'Xem đơn vị tính' },
  { code: 'unit:create', label: 'Tạo đơn vị tính' },
  { code: 'unit:update', label: 'Sửa đơn vị tính' },
  { code: 'unit:delete', label: 'Xoá đơn vị tính' },
  { code: 'product:read', label: 'Xem sản phẩm' },
  { code: 'product:create', label: 'Tạo sản phẩm' },
  { code: 'product:update', label: 'Sửa sản phẩm' },
  { code: 'product:delete', label: 'Xoá sản phẩm' },
  { code: 'drug:read', label: 'Xem danh mục thuốc CSDL Dược' },
  { code: 'drug:sync', label: 'Đồng bộ danh mục thuốc từ CSDL Dược' },
  { code: 'drug:conflict:read', label: 'Xem xung đột dữ liệu thuốc' },
  { code: 'drug:conflict:resolve', label: 'Duyệt xung đột dữ liệu thuốc' },
  { code: 'supplier:read', label: 'Xem nhà cung cấp' },
  { code: 'supplier:create', label: 'Tạo nhà cung cấp' },
  { code: 'supplier:update', label: 'Sửa nhà cung cấp' },
  { code: 'supplier:delete', label: 'Xoá nhà cung cấp' },
  { code: 'goods-receipt:read', label: 'Xem phiếu nhập kho' },
  { code: 'goods-receipt:create', label: 'Lập và sửa phiếu nhập nháp' },
  { code: 'goods-receipt:confirm', label: 'Xác nhận phiếu nhập, cập nhật thanh toán' },
  { code: 'goods-receipt:cancel', label: 'Huỷ phiếu nhập' },
  { code: 'stock:read', label: 'Xem tồn kho, sổ kho và báo cáo kho' },
  { code: 'branch-product:read', label: 'Xem ngưỡng tồn theo chi nhánh' },
  { code: 'branch-product:update', label: 'Đặt ngưỡng tồn theo chi nhánh' },
  { code: 'audit-log:read', label: 'Xem nhật ký thao tác' },
  { code: 'security-event:read', label: 'Xem sự kiện bảo mật' },
  { code: 'transfer:read', label: 'Xem phiếu điều chuyển' },
  { code: 'transfer:create', label: 'Lập phiếu điều chuyển (chi nhánh gửi)' },
  { code: 'transfer:ship', label: 'Xuất hàng điều chuyển (chi nhánh gửi)' },
  { code: 'transfer:receive', label: 'Nhận hàng điều chuyển (chi nhánh nhận)' },
  { code: 'transfer:cancel', label: 'Huỷ phiếu điều chuyển (chi nhánh gửi)' },
  { code: 'stock-adjustment:read', label: 'Xem phiếu kiểm kê, huỷ hàng, xuất dùng, trả NCC' },
  { code: 'stock-adjustment:create', label: 'Lập phiếu điều chỉnh nháp' },
  { code: 'stock-adjustment:confirm', label: 'Xác nhận phiếu điều chỉnh (ghi sổ kho)' },
  { code: 'stock-adjustment:cancel', label: 'Huỷ phiếu điều chỉnh nháp' },
  { code: 'internal-use-type:manage', label: 'Quản lý loại xuất dùng nội bộ' },
  { code: 'stock-batch:block', label: 'Khoá, mở khoá, thu hồi lô' },
  { code: 'order:read', label: 'Xem đơn hàng' },
  { code: 'order:create', label: 'Lập và sửa đơn tại quầy' },
  { code: 'order:pay', label: 'Thu tiền đơn tại quầy' },
  { code: 'order:cancel', label: 'Huỷ đơn chờ thu' },
  { code: 'order:void', label: 'Huỷ hoá đơn đã thu (hoàn tiền)' },
  { code: 'order:handle-others', label: 'Xử lý đơn chờ của người khác' },
  { code: 'order:approve-interaction', label: 'Duyệt cảnh báo tương tác thuốc' },
  { code: 'interaction-note:update', label: 'Sửa ghi chú danh mục tương tác thuốc' },
  { code: 'customer:read', label: 'Xem khách hàng' },
  { code: 'customer:create', label: 'Tạo khách hàng' },
  { code: 'customer:update', label: 'Sửa khách hàng' },
  { code: 'customer:delete', label: 'Xoá khách hàng (chưa có đơn)' },
  { code: 'customer:manage', label: 'Đổi SĐT, ngừng hoạt động khách hàng' },
  { code: 'customer-debt:read', label: 'Xem công nợ khách hàng' },
  { code: 'health-record:read', label: 'Xem bệnh sử khách hàng' },
  { code: 'health-record:create', label: 'Khai bệnh sử khách hàng' },
  { code: 'health-record:invalidate', label: 'Đánh dấu bệnh sử không còn đúng' },
  { code: 'supplier-debt:read', label: 'Xem công nợ nhà cung cấp' },
  { code: 'supplier-debt:write', label: 'Thanh toán, điều chỉnh công nợ nhà cung cấp' },
  { code: 'price-book:update', label: 'Sửa giá bán, tạo / sửa / xoá bảng giá' },
  { code: 'report:read', label: 'Xem báo cáo' },
  { code: 'report:reconcile', label: 'Xem nhật ký và chạy đối soát doanh thu' },
  { code: 'assistant-usage:read', label: 'Xem thống kê chatbot' },
  { code: 'ocr-usage:read', label: 'Xem thống kê OCR' },
  { code: 'dqg:read', label: 'Xem ghép mã và nhật ký liên thông Dược Quốc gia' },
  { code: 'dqg:write', label: 'Ghép mã thuốc với CSDL Dược Quốc gia' },
  { code: 'dqg:send', label: 'Gửi và kiểm tra phiếu liên thông Dược Quốc gia' },
  { code: 'dqg:connect', label: 'Kết nối / huỷ kết nối tài khoản CSDL Dược' },
  { code: 'system-setting:read', label: 'Xem cấu hình hệ thống' },
  { code: 'system-setting:update', label: 'Sửa cấu hình hệ thống' },
] as const satisfies readonly { code: `${PermissionModule}:${string}`; label: string }[]

export type PermissionCode = (typeof PERMISSIONS)[number]['code']

/**
 * Quyền chỉ Quản trị toàn hệ thống có (BE: `SUPER_ADMIN_ONLY_PERMISSIONS`), không cấp được cho vai trò (1509).
 * Giữ trong `PermissionCode` để `useCan` dùng được; màn phân quyền lọc khỏi danh sách chọn.
 */
export const SUPER_ADMIN_ONLY_PERMISSIONS: readonly PermissionCode[] = ['dqg:connect']
export const isGrantablePermission = (code: PermissionCode) => !SUPER_ADMIN_ONLY_PERMISSIONS.includes(code)
/** Danh mục quyền hiển thị / cấp được cho vai trò. */
export const GRANTABLE_PERMISSIONS = PERMISSIONS.filter((p) => isGrantablePermission(p.code))

export const PERMISSION_CODES = PERMISSIONS.map((p) => p.code) as [
  PermissionCode,
  ...PermissionCode[],
]

export const permissionCodeSchema = z.enum(PERMISSION_CODES)

/** Giữ mã quyền FE đã biết, bỏ mã lạ (BE có thể thêm mã trước FE) thay vì làm hỏng cả response. */
export const filterKnownPermissionCodes = (codes: readonly string[]): PermissionCode[] =>
  codes.flatMap((c) => {
    const parsed = permissionCodeSchema.safeParse(c)
    return parsed.success ? [parsed.data] : []
  })

export const permissionModuleOf = (code: PermissionCode) =>
  code.split(':')[0] as PermissionModule
