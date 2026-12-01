import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from 'vitest-browser-react'
import { setAccessToken } from '@/api/client'
import { signToken } from '@/mocks/domain/jwt'
import { buildSession } from '@/mocks/lib/session'
import { store } from '@/mocks/store'
import { useAuthStore } from '@/stores/auth-store'
import { useBranchStore } from '@/stores/branch-store'

/**
 * Render một trang soạn phiếu kho với store + MSW thật: đăng nhập user seed (mặc định `u2` quản lý chi nhánh b1),
 * chọn chi nhánh của user. Router/layout do test tự mock (vi.mock) — hàm này lo phiên + React Query.
 */
export async function renderEditorPage(ui: ReactNode, userId = 'u2') {
  const user = store.users.find((u) => u.id === userId)!
  setAccessToken(signToken({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 }))
  useAuthStore.getState().auth.setSession(buildSession(user))
  if (user.branchId) useBranchStore.getState().selectBranch(user.branchId)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}
