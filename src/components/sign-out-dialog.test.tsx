import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { SignOutDialog } from './sign-out-dialog'

const navigate = vi.fn()
const reset = vi.fn()
const logoutOnServer = vi.fn(async () => {})

// Thu hồi phiên ở server (POST /auth/logout) — test chỉ kiểm thứ tự gọi.
vi.mock('@/api/hooks/use-auth', () => ({ logoutOnServer: () => logoutOnServer() }))

const MOCK_HREF = 'https://app.test/dashboard?tab=1'

vi.mock('@/stores/auth-store', () => ({
  useAuthStore: () => ({
    auth: { reset },
  }),
}))

// SignOutDialog xoá cache query khi đăng xuất; test không có QueryClientProvider.
vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-query')>()
  return { ...actual, useQueryClient: () => ({ clear: vi.fn() }) }
})

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    useNavigate: () => navigate,
    useLocation: () => ({ href: MOCK_HREF }),
  }
})

describe('SignOutDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('thu hồi phiên ở server, chuyển về đăng nhập (giữ trang hiện tại để quay lại) rồi mới xoá phiên', async () => {
    const { getByRole } = await render(
      <SignOutDialog open onOpenChange={vi.fn()} />
    )

    await userEvent.click(getByRole('button', { name: /^Đăng xuất$/i }))

    // Handler bất đồng bộ (chờ logout server) → đợi tới khi reset được gọi.
    await vi.waitFor(() => expect(reset).toHaveBeenCalledOnce())
    expect(logoutOnServer).toHaveBeenCalledOnce()
    expect(navigate).toHaveBeenCalledWith({
      to: '/sign-in',
      search: { redirect: MOCK_HREF },
      replace: true,
    })
    // Logout cần Bearer → phải trước reset; rời trang trước reset để query trang cũ không refetch không token.
    expect(logoutOnServer.mock.invocationCallOrder[0]).toBeLessThan(navigate.mock.invocationCallOrder[0])
    expect(navigate.mock.invocationCallOrder[0]).toBeLessThan(reset.mock.invocationCallOrder[0])
  })

  it('does not call reset or navigate when Huỷ is clicked', async () => {
    const { getByRole } = await render(
      <SignOutDialog open onOpenChange={vi.fn()} />
    )

    await userEvent.click(getByRole('button', { name: /^Huỷ$/i }))

    expect(reset).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
    expect(logoutOnServer).not.toHaveBeenCalled()
  })
})
