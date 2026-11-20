import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { hasAccessToken } from '@/api/client'
import { useAuthStore } from '@/stores/auth-store'
import { UserAuthForm } from './user-auth-form'

// Thông báo tiếng Việt tường minh của contract loginRequestSchema.
const FORM_MESSAGES = {
  usernameShort: 'Tên đăng nhập phải có ít nhất 3 ký tự',
  passwordShort: 'Mật khẩu phải có ít nhất 6 ký tự',
  wrongCredentials: 'Tên đăng nhập hoặc mật khẩu không đúng',
} as const

const navigate = vi.fn()

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    useNavigate: () => navigate,
    Link: ({
      children,
      to,
      className,
      ...rest
    }: {
      children?: React.ReactNode
      to: string
      className?: string
    }) => (
      <a href={to} className={className} {...rest}>
        {children}
      </a>
    ),
  }
})

// Store thật + MSW thật (test-setup): không mock lớp auth nữa.
function renderForm(props: React.ComponentProps<typeof UserAuthForm> = {}) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <UserAuthForm {...props} />
    </QueryClientProvider>
  )
}

describe('UserAuthForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.getState().auth.reset()
  })

  it('renders fields, submit button, and forgot password link', async () => {
    const screen = await renderForm()
    await expect
      .element(screen.getByRole('textbox', { name: /^Tên đăng nhập$/i }))
      .toBeInTheDocument()
    await expect
      .element(screen.getByLabelText(/^Mật khẩu$/i))
      .toBeInTheDocument()
    await expect
      .element(screen.getByRole('button', { name: /^Đăng nhập$/i }))
      .toBeInTheDocument()
    await expect
      .element(screen.getByText(/^Quên mật khẩu\?$/i))
      .toBeInTheDocument()
  })

  it('shows validation messages when submitting empty form', async () => {
    const screen = await renderForm()
    await userEvent.click(screen.getByRole('button', { name: /^Đăng nhập$/i }))

    await expect
      .element(screen.getByText(FORM_MESSAGES.usernameShort))
      .toBeInTheDocument()
    await expect
      .element(screen.getByText(FORM_MESSAGES.passwordShort))
      .toBeInTheDocument()
    expect(navigate).not.toHaveBeenCalled()
  })

  it('shows error under password and does not navigate on wrong password', async () => {
    const screen = await renderForm()
    await userEvent.fill(
      screen.getByRole('textbox', { name: /^Tên đăng nhập$/i }),
      'duocsi1'
    )
    await userEvent.fill(screen.getByLabelText(/^Mật khẩu$/i), 'sai-mat-khau')
    await userEvent.click(screen.getByRole('button', { name: /^Đăng nhập$/i }))

    await expect
      .element(screen.getByText(FORM_MESSAGES.wrongCredentials))
      .toBeInTheDocument()
    expect(navigate).not.toHaveBeenCalled()
    expect(hasAccessToken()).toBe(false)
    expect(useAuthStore.getState().auth.session).toBeNull()
  })

  it('đăng nhập qua MSW: lưu phiên + access token (bộ nhớ) rồi chuyển về trang mặc định', async () => {
    const screen = await renderForm()
    await userEvent.fill(
      screen.getByRole('textbox', { name: /^Tên đăng nhập$/i }),
      'duocsi1'
    )
    await userEvent.fill(screen.getByLabelText(/^Mật khẩu$/i), 'matkhau123')
    await userEvent.click(screen.getByRole('button', { name: /^Đăng nhập$/i }))

    await vi.waitFor(() =>
      expect(navigate).toHaveBeenCalledWith({ to: '/', replace: true })
    )
    const { auth } = useAuthStore.getState()
    expect(auth.user?.username).toBe('duocsi1')
    // `roles[].name` là MÃ vai trò BE.
    expect(auth.session?.roles.map((r) => r.name)).toEqual(['SALES_STAFF'])
    expect(auth.session?.branchScope).toBe('BRANCH')
    expect(hasAccessToken()).toBe(true)
  })

  it('navigates to redirectTo when provided', async () => {
    const screen = await renderForm({ redirectTo: '/settings' })
    await userEvent.fill(
      screen.getByRole('textbox', { name: /^Tên đăng nhập$/i }),
      'quanly1'
    )
    await userEvent.fill(screen.getByLabelText(/^Mật khẩu$/i), 'matkhau123')
    await userEvent.click(screen.getByRole('button', { name: /^Đăng nhập$/i }))

    await vi.waitFor(() =>
      expect(navigate).toHaveBeenCalledWith({ to: '/settings', replace: true })
    )
  })
})
