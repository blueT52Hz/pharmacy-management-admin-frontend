import { afterEach, describe, expect, it } from 'vitest'
import { useAuthStore } from '@/stores/auth-store'
import { useBranchStore } from '@/stores/branch-store'
import { setScope } from './chain-view-test-utils'
import { preserveDraftsOnModeSwitch, shouldPreserveDrafts } from './unsaved-changes'

afterEach(() => {
  useBranchStore.setState({ viewAll: false, viewAllUserId: null })
  useAuthStore.setState((s) => ({ auth: { ...s.auth, session: null } }))
})

describe('giữ bản nháp khi chuyển Toàn chuỗi', () => {
  it('chỉ giữ trong ~1 giây quanh lần đổi chế độ', () => {
    expect(shouldPreserveDrafts(0)).toBe(true) // mặc định preserveUntil = 0 → chỉ đúng tại 0
    preserveDraftsOnModeSwitch(10_000)
    expect(shouldPreserveDrafts(10_500)).toBe(true)
    expect(shouldPreserveDrafts(11_001)).toBe(false)
  })

  it('unmount lúc Toàn chuỗi đang có hiệu lực → giữ nháp dù đã quá 1 giây (đổi chế độ chậm)', () => {
    preserveDraftsOnModeSwitch(10_000)
    setScope({ scope: 'ALL', chain: true })
    expect(shouldPreserveDrafts(20_000)).toBe(true)
  })

  it('không ở Toàn chuỗi (hoặc cờ của tài khoản khác) và hết cửa sổ → xoá nháp như rời trang thường', () => {
    setScope({ scope: 'ALL', chain: false })
    expect(shouldPreserveDrafts(30_000)).toBe(false)
    setScope({ scope: 'BRANCH', chain: true })
    expect(shouldPreserveDrafts(30_000)).toBe(false)
  })
})
