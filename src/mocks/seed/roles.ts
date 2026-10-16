import { PERMISSION_CODES, type PermissionCode, type Role } from '@/api/contract'

/** userCount tính lúc trả response, không lưu. */
export type StoredRole = Omit<Role, 'userCount'>

export const SUPER_ADMIN_ROLE_ID = 'r-super'

const CREATED_AT = '2026-10-01T00:00:00.000Z'

/** Mọi vai nghiệp vụ đều thấy các màn hình này (giữ hành vi menu cũ). */
const VIEW_BASIC: PermissionCode[] = [
  'drug:view', 'drug_category:view', 'supplier:view', 'customer:view',
  'goods_receipt:view', 'purchase_return:view', 'sales_order:view', 'stock:view',
  'stock_count:view', 'stock_transfer:view', 'internal_use:view', 'disposal:view',
]

const CATALOG_WRITE: PermissionCode[] = [
  'drug:create', 'drug:update', 'drug:delete',
  'drug_category:create', 'drug_category:update', 'drug_category:delete',
  'supplier:create', 'supplier:update', 'supplier:delete',
  'customer:create', 'customer:update', 'customer:delete',
]

const USER_ADMIN: PermissionCode[] = ['user:view', 'user:create', 'user:update', 'user:delete']
const ROLE_ADMIN: PermissionCode[] = ['role:view', 'role:create', 'role:update', 'role:delete']

const isAdminArea = (c: PermissionCode) => c.startsWith('user:') || c.startsWith('role:')

/**
 * Tách bạch quản trị và nghiệp vụ:
 * - SUPER_ADMIN: CHỈ quản lý người dùng + vai trò, không có quyền nghiệp vụ nào.
 * - OWNER: mọi quyền nghiệp vụ, không đụng người dùng/vai trò.
 * - MANAGER / PHARMACIST / WAREHOUSE giữ hành vi 3 vai cũ.
 */
export const seedRoles = (): StoredRole[] => [
  {
    id: SUPER_ADMIN_ROLE_ID,
    name: 'SUPER_ADMIN',
    description: 'Quản trị hệ thống: chỉ quản lý người dùng và vai trò',
    permissions: [...USER_ADMIN, ...ROLE_ADMIN],
    isSystem: true,
    createdAt: CREATED_AT,
  },
  {
    id: 'r-owner',
    name: 'OWNER',
    description: 'Chủ nhà thuốc: toàn bộ nghiệp vụ',
    permissions: PERMISSION_CODES.filter((c) => !isAdminArea(c)),
    isSystem: false,
    createdAt: CREATED_AT,
  },
  {
    id: 'r-manager',
    name: 'MANAGER',
    description: 'Quản lý chi nhánh',
    permissions: [
      ...VIEW_BASIC,
      ...CATALOG_WRITE,
      'price:update',
      'goods_receipt:write', 'purchase_return:write', 'sales_order:sell',
      'stock_count:count', 'stock_count:complete',
      'internal_use:create', 'internal_use:complete',
      'disposal:create', 'disposal:complete',
      'stock_transfer:draft', 'stock_transfer:submit',
      'stock_transfer:approve', 'stock_transfer:receive',
      'report:view', 'audit_log:view', 'dqg:view', 'dqg:write',
      'supplier_debt:view', 'supplier_debt:write', 'customer_debt:view',
      ...USER_ADMIN,
    ],
    isSystem: false,
    createdAt: CREATED_AT,
  },
  {
    id: 'r-pharmacist',
    name: 'PHARMACIST',
    description: 'Dược sĩ bán hàng',
    permissions: [...VIEW_BASIC, 'sales_order:sell', 'customer_debt:view'],
    isSystem: false,
    createdAt: CREATED_AT,
  },
  {
    id: 'r-warehouse',
    name: 'WAREHOUSE',
    description: 'Thủ kho',
    permissions: [
      ...VIEW_BASIC,
      'goods_receipt:write', 'purchase_return:write', 'stock_count:count', 'internal_use:create', 'disposal:create',
      'supplier_debt:view',
      'stock_transfer:draft', 'stock_transfer:submit', 'stock_transfer:receive',
    ],
    isSystem: false,
    createdAt: CREATED_AT,
  },
]
