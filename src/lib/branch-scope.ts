import type { BranchScope } from '@/api/contract'

/**
 * Phạm vi chi nhánh theo MÃ vai trò — bản sao `branchScopeKindOf` ở BE
 * (`src/modules/feature-auth/permission/branch-scope.ts`): vai trò toàn chuỗi (SUPER_ADMIN, ADMIN) = ALL,
 * CUSTOMER = NONE, MỌI mã còn lại (kể cả vai trò tự tạo) = BRANCH, bắt buộc có chi nhánh.
 */
export const CHAIN_WIDE_ROLE_CODES: readonly string[] = ['SUPER_ADMIN', 'ADMIN']

export function branchScopeOfRole(roleCode: string): BranchScope {
  if (CHAIN_WIDE_ROLE_CODES.includes(roleCode)) return 'ALL'
  if (roleCode === 'CUSTOMER') return 'NONE'
  return 'BRANCH'
}
