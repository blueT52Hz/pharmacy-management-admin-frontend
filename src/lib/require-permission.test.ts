import { beforeEach, describe, expect, it } from 'vitest'
import type { PermissionCode, Session } from '@/api/contract'
import { useAuthStore } from '@/stores/auth-store'
import { requireChainWide } from './require-permission'

const mk = (branchScope: Session['branchScope'], permissions: PermissionCode[]): Session => ({
  user: { id: 'u', username: 'u', fullName: 'U', email: 'u@x.vn', roleIds: ['r'], branchIds: [], isActive: true },
  roles: [{ id: 'r', name: 'R' }],
  permissions,
  isSuperAdmin: false,
  branchScope,
})

const attempt = (s: Session | null) => {
  useAuthStore.getState().auth.setSession(s)
  try {
    requireChainWide('product:read')()
    return 'ok'
  } catch (e) {
    return (e as { options?: { params?: { error?: string } } }).options?.params?.error ?? 'error'
  }
}

describe('requireChainWide (route Thiết lập giá)', () => {
  beforeEach(() => useAuthStore.getState().auth.setSession(null))

  it('vai trò toàn chuỗi có quyền → vào được', () => {
    expect(attempt(mk('ALL', ['product:read']))).toBe('ok')
  })
  it('vai trò chi nhánh dù có quyền → chuyển trang 403', () => {
    expect(attempt(mk('BRANCH', ['product:read']))).toBe('forbidden')
  })
  it('toàn chuỗi nhưng thiếu quyền, hoặc chưa đăng nhập → 403', () => {
    expect(attempt(mk('ALL', []))).toBe('forbidden')
    expect(attempt(null)).toBe('forbidden')
  })
})
