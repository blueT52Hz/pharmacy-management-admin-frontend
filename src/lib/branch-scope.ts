import type { BranchScope } from '@/api/contract'

/**
 * Phạm vi chi nhánh theo MÃ vai trò — bản sao `branchScopeKindOf` ở BE
 * (`src/modules/feature-auth/permission/branch-scope.ts`). BE không có quyền "mọi chi nhánh":
 * vai trò toàn chuỗi thấy mọi chi nhánh, vai trò gắn chi nhánh chỉ thấy đúng `branchId` của mình.
 */
export const CHAIN_WIDE_ROLE_CODES: readonly string[] = ['SUPER_ADMIN', 'ADMIN']
export const BRANCH_BOUND_ROLE_CODES: readonly string[] = ['PHARMACY_MANAGER', 'SALES_STAFF']

export function branchScopeOfRole(roleCode: string): BranchScope {
  if (CHAIN_WIDE_ROLE_CODES.includes(roleCode)) return 'ALL'
  if (BRANCH_BOUND_ROLE_CODES.includes(roleCode)) return 'BRANCH'
  return 'NONE'
}
