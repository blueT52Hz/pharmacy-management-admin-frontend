import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { worker } from '@/mocks/browser'
import { api, clearAccessToken, setAccessToken } from './client'
import {
  isSessionEnded,
  markSessionEndedLocally,
  onSessionRevoked,
  resetSessionEnded,
  useSessionNoticeStore,
} from './session-revoked'
import { SignIn } from '@/features/auth/sign-in'

// Trang SignIn cần router và form thật; test chỉ kiểm khối thông báo lý do.
vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return { ...actual, useSearch: () => ({}) }
})
vi.mock('@/features/auth/sign-in/components/user-auth-form', () => ({ UserAuthForm: () => <form /> }))
vi.mock('@/features/auth/auth-layout', () => ({ AuthLayout: ({ children }: { children: React.ReactNode }) => children }))

/** Body lỗi BE thật: cả `errorCode` lẫn `code` = 1303, kèm `details.reason` (thiếu với phiên cũ). */
const revoked = (reason?: string, message = 'Bạn đã bị đăng xuất vì tài khoản đăng nhập quá 5 thiết bị') =>
  HttpResponse.json(
    { message, errorCode: 1303, code: 1303, statusCode: 401, ...(reason && { details: { reason } }) },
    { status: 401 }
  )
const expired = () => HttpResponse.json({ message: 'Token đã hết hạn', errorCode: 1301 }, { status: 401 })

/** Mọi /probe 401 hết hạn, refresh trả `refreshResponse` — đúng luồng khi thiết bị khác đá phiên này. */
function useRevokedBackend(refreshResponse: () => Response) {
  let refreshCalls = 0
  worker.use(
    http.get('/api/probe', expired),
    http.post('/api/auth/refresh', () => {
      refreshCalls += 1
      return refreshResponse()
    })
  )
  return () => refreshCalls
}

describe('phiên bị thu hồi (SESSION_REVOKED + details.reason)', () => {
  const listener = vi.fn()
  let off: () => void

  beforeEach(() => {
    setAccessToken('token-cu') // cũng tắt cờ "đã kết thúc"
    useSessionNoticeStore.getState().clear()
    listener.mockClear()
    off = onSessionRevoked(listener)
  })
  afterEach(() => {
    off()
    clearAccessToken()
    resetSessionEnded()
  })

  it('nhiều request 401 cùng lúc chỉ refresh MỘT lần và báo MỘT lần, giữ câu của BE', async () => {
    const refreshCalls = useRevokedBackend(() => revoked('SESSION_LIMIT'))
    const results = await Promise.allSettled([api.get('/probe'), api.get('/probe'), api.get('/probe')])

    expect(results.every((r) => r.status === 'rejected')).toBe(true)
    expect(refreshCalls()).toBe(1)
    expect(listener).toHaveBeenCalledOnce()
    expect(useSessionNoticeStore.getState().notice).toEqual({
      reason: 'SESSION_LIMIT',
      message: 'Bạn đã bị đăng xuất vì tài khoản đăng nhập quá 5 thiết bị',
    })
    expect(isSessionEnded()).toBe(true)
  })

  it('đợt sau (request đến muộn, token đã bị bỏ) không báo thêm', async () => {
    useRevokedBackend(() => revoked('REVOKED_BY_USER', 'Thiết bị này đã bị đăng xuất từ thiết bị khác'))
    await api.get('/probe').catch(() => {})
    worker.use(http.get('/api/late', () => revoked('REVOKED_BY_USER')))
    await api.get('/late').catch(() => {})
    expect(listener).toHaveBeenCalledOnce()
  })

  it('BE thiếu message → câu dự phòng theo lý do', async () => {
    useRevokedBackend(() =>
      HttpResponse.json({ message: '', errorCode: 1303, details: { reason: 'PASSWORD_CHANGED' } }, { status: 401 })
    )
    await api.get('/probe').catch(() => {})
    expect(useSessionNoticeStore.getState().notice?.message).toBe('Mật khẩu đã được đổi, vui lòng đăng nhập lại')
  })

  it('dữ liệu cũ không có details → vẫn báo bằng câu BE, lý do null', async () => {
    useRevokedBackend(() => revoked(undefined, 'Phiên đăng nhập đã bị thu hồi'))
    await api.get('/probe').catch(() => {})
    expect(useSessionNoticeStore.getState().notice).toEqual({ reason: null, message: 'Phiên đăng nhập đã bị thu hồi' })
  })

  it.each(['LOGOUT', 'RELOGIN'])('%s (do chính người dùng trên máy này) → không hiện thông báo, vẫn rời app', async (reason) => {
    useRevokedBackend(() => revoked(reason, 'Phiên đăng nhập đã đăng xuất'))
    await api.get('/probe').catch(() => {})
    expect(listener).toHaveBeenCalledOnce()
    expect(useSessionNoticeStore.getState().notice).toBeNull()
  })

  it('tab này tự đăng xuất trước đó → 401 thu hồi đến muộn không báo', async () => {
    markSessionEndedLocally()
    useRevokedBackend(() => revoked('LOGOUT_ALL'))
    await api.get('/probe').catch(() => {})
    expect(listener).not.toHaveBeenCalled()
    expect(useSessionNoticeStore.getState().notice).toBeNull()
  })

  it('401 khác (cookie hết hạn) không phải thu hồi → không báo lý do; refresh thành công không ảnh hưởng', async () => {
    useRevokedBackend(() => HttpResponse.json({ message: 'Token đã hết hạn', errorCode: 1301 }, { status: 401 }))
    await api.get('/probe').catch(() => {})
    expect(listener).not.toHaveBeenCalled()

    setAccessToken('token-cu')
    worker.use(
      http.get('/api/probe', ({ request }) =>
        request.headers.get('Authorization') === 'Bearer token-moi' ? HttpResponse.json({ ok: true }) : expired()
      ),
      http.post('/api/auth/refresh', () => HttpResponse.json({ accessToken: 'token-moi' }))
    )
    expect((await api.get('/probe')).data).toEqual({ ok: true })
    expect(isSessionEnded()).toBe(false)
  })

  it('đăng nhập lại (token mới) → lần thu hồi sau lại được báo', async () => {
    useRevokedBackend(() => revoked('SESSION_LIMIT'))
    await api.get('/probe').catch(() => {})
    setAccessToken('token-dang-nhap-lai')
    await api.get('/probe').catch(() => {})
    expect(listener).toHaveBeenCalledTimes(2)
  })
})

describe('trang đăng nhập hiện lý do bị đăng xuất', () => {
  it('có thông báo → hiện đúng một khối, không có thì không hiện', async () => {
    useSessionNoticeStore.setState({
      notice: { reason: 'REVOKED_BY_USER', message: 'Thiết bị này đã bị đăng xuất từ thiết bị khác' },
    })
    const s = await render(<SignIn />)
    await expect.element(s.getByText('Thiết bị này đã bị đăng xuất từ thiết bị khác')).toBeVisible()
    expect(s.getByTestId('session-revoked-notice').elements()).toHaveLength(1)

    useSessionNoticeStore.getState().clear()
    await vi.waitFor(() => expect(s.getByTestId('session-revoked-notice').elements()).toHaveLength(0))
  })
})
