import { branchScopeOfRole } from '@/lib/branch-scope'
import type { StoredRole } from '@/mocks/seed/roles'
import type { StoredUser } from '@/mocks/seed/users'
import { store } from '@/mocks/store'
import { beError } from './be-error'
import { levelOfUser } from './user-view'

/**
 * Luật nghiệp vụ user của BE, viết lại cho mock. Mỗi hàm trả Response lỗi hoặc null (hợp lệ).
 * Người gọi `caller`: SUPER_ADMIN bỏ qua luật level; vai trò không phạm vi ALL chỉ thao tác trong chi nhánh mình.
 */
const isSuper = (u: StoredUser) => u.roleCode === 'SUPER_ADMIN'
const isChainWide = (u: StoredUser) => branchScopeOfRole(u.roleCode) === 'ALL'

/** Chi nhánh phải nằm trong phạm vi của người gọi (1506). */
export function checkBranchScope(caller: StoredUser, branchId: string | null): Response | null {
  if (isChainWide(caller) || (branchId !== null && branchId === caller.branchId)) return null
  return beError(1506, 'Bạn không có quyền thao tác ở chi nhánh này')
}

/** Luật 10: vai trò phạm vi BRANCH bắt buộc có chi nhánh, vai trò ALL thì không được có (1602). */
export function checkBranchFit(role: StoredRole, branchId: string | null): Response | null {
  const scope = branchScopeOfRole(role.code)
  if (scope === 'BRANCH' && !branchId) return beError(1602, 'Vai trò này bắt buộc có chi nhánh')
  if (scope === 'ALL' && branchId) return beError(1602, 'Vai trò toàn chuỗi không gắn chi nhánh')
  if (branchId && !store.branches.some((b) => b.id === branchId)) {
    return beError(1602, 'Chi nhánh không tồn tại')
  }
  return null
}

/** Gán được vai trò này không: không phải SUPER_ADMIN/CUSTOMER (1603), level thấp hơn mình (1508). */
export function checkRoleAssignable(caller: StoredUser, role: StoredRole): Response | null {
  if (role.code === 'SUPER_ADMIN' || role.code === 'CUSTOMER') {
    return beError(1603, 'Không thể gán vai trò này')
  }
  if (!isSuper(caller) && role.level >= levelOfUser(caller)) {
    return beError(1508, 'Không thể gán vai trò có level ngang hoặc cao hơn bạn')
  }
  return null
}

/** Thao tác lên user khác: không tự thao tác (1605), không đụng SUPER_ADMIN (1604), chi nhánh (1200), level (1508). */
export function checkCanManage(caller: StoredUser, target: StoredUser): Response | null {
  // Như BE (BS-05): user ngoài phạm vi chi nhánh coi như không tồn tại (1200).
  if (!isChainWide(caller) && target.branchId !== caller.branchId) {
    return beError(1200, 'Không tìm thấy người dùng')
  }
  if (target.id === caller.id) return beError(1605, 'Không thể thao tác trên chính mình')
  if (isSuper(caller)) return null
  if (isSuper(target)) return beError(1604, 'Không thể thao tác trên SUPER_ADMIN')
  if (levelOfUser(target) >= levelOfUser(caller)) {
    return beError(1508, 'Không thể thao tác trên người có level ngang hoặc cao hơn bạn')
  }
  return null
}

/** Trùng username / SĐT / email với user khác (1601). Email so không phân biệt hoa thường. */
export function checkDuplicate(
  input: { username?: string; phoneNumber?: string; email?: string | null },
  exceptId?: string
): Response | null {
  const others = store.users.filter((u) => u.id !== exceptId)
  if (input.username && others.some((u) => u.username === input.username)) {
    return beError(1601, 'Tên đăng nhập đã tồn tại')
  }
  if (input.phoneNumber && others.some((u) => u.phoneNumber === input.phoneNumber)) {
    return beError(1601, 'Số điện thoại đã tồn tại')
  }
  const email = input.email?.toLowerCase()
  if (email && others.some((u) => u.email?.toLowerCase() === email)) {
    return beError(1601, 'Email đã tồn tại')
  }
  return null
}

