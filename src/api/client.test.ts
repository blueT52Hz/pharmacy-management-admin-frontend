import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { worker } from '@/mocks/browser'
import { api, clearAccessToken, getAccessToken, hasAccessToken, setAccessToken } from './client'

const unauthorized = () => HttpResponse.json({ message: 'hết hạn', errorCode: 1300 }, { status: 401 })

/**
 * Access token chỉ nằm trong bộ nhớ; refresh token là cookie httpOnly do BE đặt (JS không đọc/gửi tay) — request
 * `/auth/refresh` không mang Bearer của refresh token như bản cũ.
 */
describe('api client', () => {
  beforeEach(() => clearAccessToken())

  it('gắn Bearer access token vào request', async () => {
    setAccessToken('token-abc')
    let seen: string | null = null
    worker.use(
      http.get('/api/probe', ({ request }) => {
        seen = request.headers.get('Authorization')
        return HttpResponse.json({ ok: true })
      })
    )
    await api.get('/probe')
    expect(seen).toBe('Bearer token-abc')
  })

  it('không gắn header khi chưa có token', async () => {
    let seen: string | null = 'chua-chay'
    worker.use(
      http.get('/api/probe', ({ request }) => {
        seen = request.headers.get('Authorization')
        return HttpResponse.json({ ok: true })
      })
    )
    await api.get('/probe')
    expect(seen).toBeNull()
  })

  it('gặp 401 thì refresh rồi thử lại đúng một lần với token mới', async () => {
    setAccessToken('token-cu')
    let calls = 0
    worker.use(
      http.get('/api/probe', ({ request }) => {
        calls += 1
        return request.headers.get('Authorization') === 'Bearer token-moi' ? HttpResponse.json({ ok: true }) : unauthorized()
      }),
      http.post('/api/auth/refresh', () => HttpResponse.json({ accessToken: 'token-moi' }))
    )
    const res = await api.get('/probe')
    expect(res.data).toEqual({ ok: true })
    expect(calls).toBe(2)
    expect(getAccessToken()).toBe('token-moi')
  })

  it('refresh cũng 401 thì bật lỗi ra, không lặp vô hạn, và bỏ token', async () => {
    setAccessToken('token-cu')
    let probeCalls = 0
    let refreshCalls = 0
    worker.use(
      http.get('/api/probe', () => {
        probeCalls += 1
        return unauthorized()
      }),
      http.post('/api/auth/refresh', () => {
        refreshCalls += 1
        return unauthorized()
      })
    )
    await expect(api.get('/probe')).rejects.toThrow()
    expect(probeCalls).toBe(1)
    expect(refreshCalls).toBe(1)
    expect(hasAccessToken()).toBe(false)
  })

  it('nhiều request cùng 401 chỉ gọi refresh MỘT lần', async () => {
    setAccessToken('token-cu')
    let refreshCalls = 0
    worker.use(
      http.get('/api/probe', ({ request }) =>
        request.headers.get('Authorization') === 'Bearer token-moi' ? HttpResponse.json({ ok: true }) : unauthorized()
      ),
      http.post('/api/auth/refresh', () => {
        refreshCalls += 1
        return HttpResponse.json({ accessToken: 'token-moi' })
      })
    )
    await Promise.all([api.get('/probe'), api.get('/probe'), api.get('/probe')])
    expect(refreshCalls).toBe(1)
  })

  it('F7: refresh bị 429 thì chờ rồi thử lại, không đăng xuất', async () => {
    setAccessToken('token-cu')
    let refreshCalls = 0
    worker.use(
      http.get('/api/probe', ({ request }) =>
        request.headers.get('Authorization') === 'Bearer token-moi' ? HttpResponse.json({ ok: true }) : unauthorized()
      ),
      http.post('/api/auth/refresh', () => {
        refreshCalls += 1
        return refreshCalls === 1
          ? HttpResponse.json({ message: 'Too Many Requests', errorCode: 1003 }, { status: 429, headers: { 'Retry-After': '1' } })
          : HttpResponse.json({ accessToken: 'token-moi' })
      })
    )
    const res = await api.get('/probe')
    expect(res.data).toEqual({ ok: true })
    expect(refreshCalls).toBe(2)
  })

  it('F7: refresh 429 mãi thì ném lỗi 429 (không phải 401) và GIỮ token', async () => {
    setAccessToken('token-cu')
    worker.use(
      http.get('/api/probe', unauthorized),
      http.post('/api/auth/refresh', () =>
        HttpResponse.json({ message: 'Too Many Requests', errorCode: 1003 }, { status: 429, headers: { 'Retry-After': '1' } })
      )
    )
    const error = await api.get('/probe').catch((e: unknown) => e)
    expect((error as { response?: { status?: number } }).response?.status).toBe(429)
    expect(getAccessToken()).toBe('token-cu')
  }, 10_000)

  it('không refresh khi chính request refresh trả 401', async () => {
    setAccessToken('token-cu')
    let refreshCalls = 0
    worker.use(
      http.post('/api/auth/refresh', () => {
        refreshCalls += 1
        return unauthorized()
      })
    )
    await expect(api.post('/auth/refresh', null, { _skipAuthRefresh: true })).rejects.toThrow()
    expect(refreshCalls).toBe(1)
  })
})
