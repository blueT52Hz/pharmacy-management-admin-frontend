import { PERMISSION_CODES, type PermissionCode, type Role } from '@/api/contract'

/** userCount tính lúc trả response, không lưu. */
export type StoredRole = Omit<Role, 'userCount'>

export const SUPER_ADMIN_ROLE_ID = 'r-super'

const CREATED_AT = '2026-10-01T00:00:00.000Z'

const CATALOG_READ: PermissionCode[] = [
  'branch:read', 'category:read', 'manufacturer:read', 'unit:read', 'product:read', 'supplier:read',
]
const SALES: PermissionCode[] = ['order:read', 'order:create', 'order:pay', 'order:cancel']
const STOCK_WRITE: PermissionCode[] = [
  'goods-receipt:read', 'goods-receipt:create', 'goods-receipt:confirm', 'goods-receipt:cancel',
  'stock:read', 'branch-product:read', 'branch-product:update', 'audit-log:read',
  'transfer:read', 'transfer:create', 'transfer:ship', 'transfer:receive', 'transfer:cancel',
  'stock-adjustment:read', 'stock-adjustment:create', 'stock-adjustment:confirm', 'stock-adjustment:cancel',
  'stock-batch:block',
]
const UI_ONLY: PermissionCode[] = [
  'customer:read', 'customer:create', 'customer:update', 'customer:delete', 'customer-debt:read',
  'supplier-debt:read', 'supplier-debt:write', 'price-book:update', 'report:read', 'dqg:read', 'dqg:write',
]

/**
 * Năm vai trò hệ thống, quyền chép đúng `DEFAULT_ROLE_GRANTS` của BE
 * (`src/modules/feature-auth/permission/role.constant.ts`) để chế độ mock và BE thật hiện cùng bộ menu.
 * `name` là mã vai trò BE; `/permission/me` của mock trả đúng mã này.
 */
export const seedRoles = (): StoredRole[] => [
  {
    id: SUPER_ADMIN_ROLE_ID,
    name: 'SUPER_ADMIN',
    description: 'Quản trị toàn hệ thống — toàn quyền',
    // BE: SUPER_ADMIN bỏ qua mọi kiểm tra, /permission/me trả đủ mã.
    permissions: [...PERMISSION_CODES],
    isSystem: true,
    createdAt: CREATED_AT,
  },
  {
    id: 'r-admin',
    name: 'ADMIN',
    description: 'Quản trị viên — quản trị trong phạm vi được phân quyền',
    permissions: [
      'permission:read',
      'branch:create', 'branch:update', 'branch:delete',
      'user:read', 'user:update', 'user:delete',
      'category:create', 'category:update', 'category:delete',
      'manufacturer:create', 'manufacturer:update', 'manufacturer:delete',
      'unit:create', 'unit:update', 'unit:delete',
      'product:create', 'product:update', 'product:delete',
      'supplier:create', 'supplier:update', 'supplier:delete',
      ...CATALOG_READ, ...STOCK_WRITE, ...SALES, ...UI_ONLY, 'dqg:connect',
    ],
    isSystem: true,
    createdAt: CREATED_AT,
  },
  {
    id: 'r-manager',
    name: 'PHARMACY_MANAGER',
    description: 'Quản lý nhà thuốc — quản lý một chi nhánh',
    permissions: ['user:read', ...CATALOG_READ, ...STOCK_WRITE, ...SALES, ...UI_ONLY],
    isSystem: true,
    createdAt: CREATED_AT,
  },
  {
    id: 'r-sales',
    name: 'SALES_STAFF',
    description: 'Nhân viên bán hàng / dược sĩ',
    permissions: [
      ...CATALOG_READ,
      'goods-receipt:read', 'stock:read', 'branch-product:read', 'transfer:read', 'stock-adjustment:read',
      ...SALES,
      'customer:read', 'customer:create', 'customer:update', 'customer-debt:read',
    ],
    isSystem: true,
    createdAt: CREATED_AT,
  },
  {
    id: 'r-customer',
    name: 'CUSTOMER',
    description: 'Khách hàng mua thuốc — không dùng trang quản trị',
    permissions: [],
    isSystem: true,
    createdAt: CREATED_AT,
  },
]
