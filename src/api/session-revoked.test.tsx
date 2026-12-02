import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { worker } from '@/mocks/browser'
import { api, clearAccessToken, refreshAccessToken, setAccessToken } from './client'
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
/** Không có / sai cookie refresh (BE đã xoá cookie sau lần từ chối trước). */
const invalidToken = () =>
  HttpResponse.json({ message: 'Token không hợp lệ hoặc không được cung cấp', errorCode: 1300 }, { status: 401 })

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

  it('request 1303 có lý do, refresh trả 1300 (cookie đã bị BE xoá) → vẫn báo lý do của request gốc', async () => {
    worker.use(
      http.get('/api/probe', () => revoked('REVOKED_BY_USER', 'Thiết bị này đã bị đăng xuất từ thiết bị khác')),
      http.post('/api/auth/refresh', invalidToken)
    )
    await api.get('/probe').catch(() => {})
    expect(listener).toHaveBeenCalledOnce()
    expect(useSessionNoticeStore.getState().notice).toEqual({
      reason: 'REVOKED_BY_USER',
      message: 'Thiết bị này đã bị đăng xuất từ thiết bị khác',
    })
  })

  it.each([
    ['1301 (phiên hết hạn tự nhiên)', expired],
    ['1303 không có lý do', () => revoked(undefined, 'Phiên đăng nhập đã bị thu hồi')],
  ])('request %s, refresh trả 1300 → không báo "bị đăng xuất"', async (_label, probe) => {
    worker.use(http.get('/api/probe', probe), http.post('/api/auth/refresh', invalidToken))
    const e = await api.get('/probe').catch((err: unknown) => err)
    expect((e as { response?: { status?: number } }).response?.status).toBe(401)
    expect(listener).not.toHaveBeenCalled()
    expect(useSessionNoticeStore.getState().notice).toBeNull()
  })

  it('tab khác cùng trình duyệt đăng nhập lại: 1303 RELOGIN rồi refresh bằng cookie mới thành công → không bị đá', async () => {
    let refreshCalls = 0
    worker.use(
      http.get('/api/probe', ({ request }) =>
        request.headers.get('Authorization') === 'Bearer token-moi'
          ? HttpResponse.json({ ok: true })
          : revoked('RELOGIN', 'Phiên cũ đã được thay bằng lần đăng nhập mới trên trình duyệt này')
      ),
      http.post('/api/auth/refresh', () => {
        refreshCalls += 1
        return HttpResponse.json({ accessToken: 'token-moi' })
      })
    )
    expect((await api.get('/probe')).data).toEqual({ ok: true })
    expect(refreshCalls).toBe(1)
    expect(listener).not.toHaveBeenCalled()
    expect(useSessionNoticeStore.getState().notice).toBeNull()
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

describe('khởi động app (beforeLoad refresh khi chưa có access token)', () => {
  const listener = vi.fn()
  let off: () => void

  beforeEach(() => {
    clearAccessToken()
    resetSessionEnded()
    useSessionNoticeStore.getState().clear()
    listener.mockClear()
    off = onSessionRevoked(listener)
  })
  afterEach(() => {
    off()
    clearAccessToken()
    resetSessionEnded()
    useSessionNoticeStore.getState().clear()
  })

  it('refresh trả 1303 → báo lý do MỘT lần; BE đã xoá cookie nên lần khởi động sau (1300) không báo gì', async () => {
    let calls = 0
    worker.use(
      http.post('/api/auth/refresh', () => {
        calls += 1
        return calls === 1 ? revoked('SESSION_LIMIT') : invalidToken()
      })
    )
    await expect(refreshAccessToken()).rejects.toBeTruthy()
    expect(listener).toHaveBeenCalledOnce()
    expect(useSessionNoticeStore.getState().notice?.reason).toBe('SESSION_LIMIT')

    // Trang đăng nhập đã hiện và xoá thông báo; F5 lại → 1300.
    useSessionNoticeStore.getState().clear()
    resetSessionEnded()
    await expect(refreshAccessToken()).rejects.toBeTruthy()
    expect(listener).toHaveBeenCalledOnce()
    expect(useSessionNoticeStore.getState().notice).toBeNull()
  })

  it.each([
    ['1300', invalidToken],
    ['1301', expired],
  ])('refresh trả %s → không hiện thông báo nào', async (_code, response) => {
    worker.use(http.post('/api/auth/refresh', response))
    await expect(refreshAccessToken()).rejects.toBeTruthy()
    expect(listener).not.toHaveBeenCalled()
    expect(useSessionNoticeStore.getState().notice).toBeNull()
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
