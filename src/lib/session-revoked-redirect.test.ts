import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '@/api/contract'
import { useAuthStore } from '@/stores/auth-store'
import { createSessionRevokedRedirect } from './session-revoked-redirect'

const setup = (href = '/sales-orders?page=2') => {
  const order: string[] = []
  const toSignIn = vi.fn(async (redirect: string) => {
    order.push(`navigate:${redirect}`)
    // Lúc rời trang phiên vẫn còn: xoá phiên SAU khi điều hướng xong.
    order.push(`session:${useAuthStore.getState().auth.session ? 'con' : 'het'}`)
  })
  const clearCache = vi.fn(() => order.push('clearCache'))
  const handler = createSessionRevokedRedirect({ currentHref: () => href, toSignIn, clearCache })
  return { handler, toSignIn, clearCache, order }
}

describe('createSessionRevokedRedirect (listener main.tsx)', () => {
  afterEach(() => useAuthStore.getState().auth.reset())

  it('đang trong app → về /sign-in giữ redirect là URL hiện tại, rồi mới xoá phiên + cache', async () => {
    useAuthStore.getState().auth.setSession({ user: { id: 'u1' } } as unknown as Session)
    const { handler, toSignIn, clearCache, order } = setup()
    await handler()
    expect(toSignIn).toHaveBeenCalledExactlyOnceWith('/sales-orders?page=2')
    expect(clearCache).toHaveBeenCalledOnce()
    expect(order).toEqual(['navigate:/sales-orders?page=2', 'session:con', 'clearCache'])
    expect(useAuthStore.getState().auth.session).toBeNull()
  })

  it('chưa có session (khởi động, beforeLoad tự chuyển trang) → bỏ qua', async () => {
    const { handler, toSignIn, clearCache } = setup()
    await handler()
    expect(toSignIn).not.toHaveBeenCalled()
    expect(clearCache).not.toHaveBeenCalled()
  })
})
