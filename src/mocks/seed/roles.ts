import { PERMISSION_CODES, type PermissionCode } from '@/api/contract'

/**
 * Vai trò trong store mock. `id` chỉ là khoá nội bộ (BE trả `role.id` trong BeUser); FE dùng `code`.
 * `permissionCount`/`userCount` tính lúc trả response, không lưu.
 */
export interface StoredRole {
  id: string
  code: string
  name: string
  description: string | null
  level: number
  isSystem: boolean
  createdAt: string
  permissions: PermissionCode[]
  /** Xoá mềm như BE: có giá trị = đã xoá, `code` bị đổi thành `<code>_DEL_<hậu tố>` để nhả mã. */
  deletedAt?: string
}

export const SUPER_ADMIN_ROLE_ID = 'r-super'

const CREATED_AT = '2026-10-01T00:00:00.000Z'

const CATALOG_READ: PermissionCode[] = [
  'branch:read', 'category:read', 'manufacturer:read', 'unit:read', 'product:read', 'supplier:read',
]
/** `order:void` (huỷ hoá đơn đã thu) tách riêng: chỉ ADMIN + PM, như BE 19/11 (M3). `order:handle-others` (BE 20/11) cũng vậy. */
const SALES: PermissionCode[] = ['order:read', 'order:create', 'order:pay', 'order:cancel']
const STOCK_WRITE: PermissionCode[] = [
  'goods-receipt:read', 'goods-receipt:create', 'goods-receipt:confirm', 'goods-receipt:cancel',
  'stock:read', 'branch-product:read', 'branch-product:update', 'audit-log:read',
  'transfer:read', 'transfer:create', 'transfer:ship', 'transfer:receive', 'transfer:cancel',
  'stock-adjustment:read', 'stock-adjustment:create', 'stock-adjustment:confirm', 'stock-adjustment:cancel',
  'stock-batch:block',
]
const UI_ONLY: PermissionCode[] = [
  'customer:read', 'customer:create', 'customer:update', 'customer:delete', 'customer:manage', 'customer-debt:read',
  'health-record:read', 'health-record:create', 'health-record:invalidate',
  'supplier-debt:read', 'supplier-debt:write', 'price-book:update', 'report:read', 'dqg:read', 'dqg:write',
  'interaction-note:update',
]

/**
 * Năm vai trò hệ thống, quyền chép đúng `DEFAULT_ROLE_GRANTS` của BE
 * (`src/modules/feature-auth/permission/role.constant.ts`) để chế độ mock và BE thật hiện cùng bộ menu.
 * `code` là mã vai trò BE, `level` theo BE (100/80/60/40/20); `/permission/me` của mock trả đúng mã này.
 */
export const seedRoles = (): StoredRole[] => [
  {
    id: SUPER_ADMIN_ROLE_ID,
    code: 'SUPER_ADMIN',
    name: 'Quản trị tối cao',
    level: 100,
    description: 'Quản trị toàn hệ thống - toàn quyền',
    // BE: SUPER_ADMIN bỏ qua mọi kiểm tra, /permission/me trả đủ mã.
    permissions: [...PERMISSION_CODES],
    isSystem: true,
    createdAt: CREATED_AT,
  },
  {
    id: 'r-admin',
    code: 'ADMIN',
    name: 'Quản trị viên',
    level: 80,
    description: 'Quản trị viên - quản trị trong phạm vi được phân quyền',
    permissions: [
      'permission:read',
      'branch:create', 'branch:update', 'branch:delete',
      'user:read', 'user:create', 'user:update', 'user:delete', 'user:role:update',
      'category:create', 'category:update', 'category:delete',
      'manufacturer:create', 'manufacturer:update', 'manufacturer:delete',
      'unit:create', 'unit:update', 'unit:delete',
      'product:create', 'product:update', 'product:delete',
      'supplier:create', 'supplier:update', 'supplier:delete',
      ...CATALOG_READ, ...STOCK_WRITE, ...SALES, 'order:void', 'order:handle-others', ...UI_ONLY, 'dqg:send',
      'assistant-usage:read',
      'ocr-usage:read',
    ],
    isSystem: true,
    createdAt: CREATED_AT,
  },
  {
    id: 'r-manager',
    code: 'PHARMACY_MANAGER',
    name: 'Quản lý nhà thuốc',
    level: 60,
    description: 'Quản lý nhà thuốc - quản lý một chi nhánh',
    permissions: ['permission:read', 'user:read', 'user:create', 'user:update', 'user:delete', 'user:role:update', ...CATALOG_READ, ...STOCK_WRITE, ...SALES, 'order:void', 'order:handle-others', ...UI_ONLY],
    isSystem: true,
    createdAt: CREATED_AT,
  },
  {
    id: 'r-sales',
    code: 'SALES_STAFF',
    name: 'Nhân viên bán hàng',
    level: 40,
    description: 'Nhân viên bán hàng / dược sĩ',
    permissions: [
      ...CATALOG_READ,
      'goods-receipt:read', 'stock:read', 'branch-product:read', 'transfer:read', 'stock-adjustment:read',
      ...SALES,
      'customer:read', 'customer:create', 'customer:update', 'customer-debt:read',
      'health-record:read', 'health-record:create',
    ],
    isSystem: true,
    createdAt: CREATED_AT,
  },
  {
    id: 'r-customer',
    code: 'CUSTOMER',
    name: 'Khách hàng',
    level: 20,
    description: 'Khách hàng mua thuốc - không dùng trang quản trị',
    permissions: [],
    isSystem: true,
    createdAt: CREATED_AT,
  },
]
