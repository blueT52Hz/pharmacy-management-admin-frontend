import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '@/api/contract'
import { clearCookies } from '@/test-utils/cookies'
import { useAuthStore } from './auth-store'

const ownerSession: Session = {
  user: {
    id: 'u1', username: 'chuhieuthuoc', fullName: 'Chủ', email: 'c@x.vn',
    roleIds: ['r-owner'], branchIds: [], isActive: true,
  },
  roles: [{ id: 'r-owner', name: 'OWNER' }],
  permissions: ['branch:access_all'],
  isSuperAdmin: false,
}

describe('auth store', () => {
  beforeEach(() => useAuthStore.getState().auth.reset())

  it('mặc định chưa đăng nhập', () => {
    expect(useAuthStore.getState().auth.user).toBeNull()
    expect(useAuthStore.getState().auth.accessToken).toBe('')
  })

  it('lưu user và token', () => {
    useAuthStore.getState().auth.setSession(ownerSession)
    useAuthStore.getState().auth.setTokens('at', 'rt')
    expect(useAuthStore.getState().auth.user?.username).toBe('chuhieuthuoc')
    expect(useAuthStore.getState().auth.session?.roles[0].name).toBe('OWNER')
    expect(useAuthStore.getState().auth.accessToken).toBe('at')
  })

  it('reset xóa cả user và token', () => {
    useAuthStore.getState().auth.setSession(ownerSession)
    useAuthStore.getState().auth.setTokens('at', 'rt')
    useAuthStore.getState().auth.reset()
    expect(useAuthStore.getState().auth.user).toBeNull()
    expect(useAuthStore.getState().auth.session).toBeNull()
    expect(useAuthStore.getState().auth.accessToken).toBe('')
  })
})

// Giữ lại các ca persistence của test cũ, đổi theo API mới (setTokens/reset).
describe('auth store persistence (cookie)', () => {
  beforeEach(() => {
    clearCookies()
    vi.resetModules()
  })

  const load = async () => (await import('./auth-store')).useAuthStore

  it('token đã lưu được đọc lại sau khi reload module', async () => {
    const store = await load()
    store.getState().auth.setTokens('session-token', 'refresh-token')

    vi.resetModules()
    const after = await load()
    expect(after.getState().auth.accessToken).toBe('session-token')
    expect(after.getState().auth.refreshToken).toBe('refresh-token')
  })

  it('reset xóa token đã persist', async () => {
    const store = await load()
    store.getState().auth.setTokens('to-clear', 'rt')
    store.getState().auth.reset()

    vi.resetModules()
    const after = await load()
    expect(after.getState().auth.accessToken).toBe('')
    expect(after.getState().auth.user).toBeNull()
  })
})
