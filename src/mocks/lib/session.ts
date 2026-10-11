import type { Session, User } from '@/api/contract'
import { effectivePermissions } from '@/lib/rbac-guards'
import { DEMO_PASSWORD } from '@/mocks/seed/users'
import { store } from '@/mocks/store'

/**
 * Tính session TẠI THỜI ĐIỂM request từ store: sửa role là có hiệu lực ngay
 * với request kế tiếp của mọi user đang giữ role đó.
 */
export function buildSession(user: User): Session {
  const roles = store.roles.filter((r) => user.roleIds.includes(r.id))
  return {
    user,
    roles: roles.map((r) => ({ id: r.id, name: r.name })),
    // Superadmin cũng chỉ có đúng quyền của role (user:*, role:*).
    permissions: effectivePermissions(user.roleIds, store.roles),
    isSuperAdmin: roles.some((r) => r.isSystem),
  }
}

export const passwordOf = (userId: string) => store.passwords[userId] ?? DEMO_PASSWORD
