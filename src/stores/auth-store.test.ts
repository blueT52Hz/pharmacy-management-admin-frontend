import { beforeEach, describe, expect, it } from 'vitest'
import type { Session } from '@/api/contract'
import { getAccessToken, hasAccessToken, setAccessToken } from '@/api/client'
import { useAuthStore } from './auth-store'

const adminSession: Session = {
  user: {
    id: 'u1', username: 'admin', fullName: 'Quản trị viên', email: 'admin@x.vn',
    roleIds: ['r-admin'], branchIds: [], isActive: true,
  },
  roles: [{ id: 'r-admin', name: 'ADMIN' }],
  permissions: ['branch:read', 'user:read'],
  isSuperAdmin: false,
  branchScope: 'ALL',
}

/**
 * Phiên chỉ nằm trong bộ nhớ (access token ở `api/client`, refresh token trong cookie httpOnly do BE giữ) — không còn
 * setTokens / lưu cookie phía JS như bản cũ.
 */
describe('auth store', () => {
  beforeEach(() => useAuthStore.getState().auth.reset())

  it('mặc định chưa đăng nhập', () => {
    expect(useAuthStore.getState().auth.session).toBeNull()
    expect(useAuthStore.getState().auth.user).toBeNull()
  })

  it('setSession lưu phiên và bản sao user', () => {
    useAuthStore.getState().auth.setSession(adminSession)
    expect(useAuthStore.getState().auth.session?.roles[0].name).toBe('ADMIN')
    expect(useAuthStore.getState().auth.user?.username).toBe('admin')
  })

  it('setSession(null) bỏ cả user', () => {
    useAuthStore.getState().auth.setSession(adminSession)
    useAuthStore.getState().auth.setSession(null)
    expect(useAuthStore.getState().auth.user).toBeNull()
  })

  it('reset xoá phiên và access token trong bộ nhớ', () => {
    setAccessToken('at')
    useAuthStore.getState().auth.setSession(adminSession)
    useAuthStore.getState().auth.reset()
    expect(useAuthStore.getState().auth.session).toBeNull()
    expect(useAuthStore.getState().auth.user).toBeNull()
    expect(hasAccessToken()).toBe(false)
    expect(getAccessToken()).toBe('')
  })
})
