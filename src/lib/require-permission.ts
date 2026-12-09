import { redirect } from '@tanstack/react-router'
import type { PermissionCode } from '@/api/contract'
import { useAuthStore } from '@/stores/auth-store'
import { can, canAccessAllBranches } from './authz'

/** Dùng làm `beforeLoad` của route: thiếu quyền → trang 403 chung. */
export function requirePermission(perm: PermissionCode) {
  return () => {
    if (!can(useAuthStore.getState().auth.session, perm)) {
      throw redirect({ to: '/errors/$error', params: { error: 'forbidden' } })
    }
  }
}

/**
 * `beforeLoad` cho màn hình nghiệp vụ không gắn quyền cụ thể (Tổng quan, Phân tích thuốc):
 * superadmin chỉ quản trị người dùng/vai trò nên chuyển thẳng về trang Người dùng.
 */
export function redirectSuperAdmin() {
  if (useAuthStore.getState().auth.session?.isSuperAdmin) {
    throw redirect({ to: '/users' })
  }
}

/** Cùng luật với `requirePermission` nhưng chỉ cho vai trò toàn chuỗi (ADMIN, SUPER_ADMIN) vào; vai trò khác → trang 403. */
export function requireChainWide(perm: PermissionCode) {
  const needPermission = requirePermission(perm)
  return () => {
    needPermission()
    if (!canAccessAllBranches(useAuthStore.getState().auth.session)) {
      throw redirect({ to: '/errors/$error', params: { error: 'forbidden' } })
    }
  }
}
