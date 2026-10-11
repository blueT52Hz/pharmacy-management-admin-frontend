import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { worker } from '@/mocks/browser'
import { api, clearAuthTokens, setAuthTokens } from './client'

describe('api client', () => {
  beforeEach(() => clearAuthTokens())

  it('gắn Bearer token vào request', async () => {
    setAuthTokens('token-abc', 'refresh-abc')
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

  it('gặp 401 thì refresh rồi thử lại đúng một lần', async () => {
    setAuthTokens('token-cu', 'refresh-ok')
    let calls = 0
    worker.use(
      http.get('/api/probe', ({ request }) => {
        calls += 1
        const t = request.headers.get('Authorization')
        if (t === 'Bearer token-moi') return HttpResponse.json({ ok: true })
        return HttpResponse.json({ code: 'UNAUTHORIZED', message: 'hết hạn' }, { status: 401 })
      }),
      http.post('/api/auth/refresh', () =>
        HttpResponse.json({ accessToken: 'token-moi', refreshToken: 'refresh-moi' })
      )
    )
    const res = await api.get('/probe')
    expect(res.data).toEqual({ ok: true })
    expect(calls).toBe(2)
  })

  // Review Focus #1: refresh cũng fail thì KHÔNG được lặp vô hạn
  it('refresh cũng 401 thì bật lỗi ra, không lặp vô hạn', async () => {
    setAuthTokens('token-cu', 'refresh-die')
    let probeCalls = 0
    let refreshCalls = 0
    worker.use(
      http.get('/api/probe', () => {
        probeCalls += 1
        return HttpResponse.json({ code: 'UNAUTHORIZED', message: 'hết hạn' }, { status: 401 })
      }),
      http.post('/api/auth/refresh', () => {
        refreshCalls += 1
        return HttpResponse.json({ code: 'UNAUTHORIZED', message: 'refresh hỏng' }, { status: 401 })
      })
    )
    await expect(api.get('/probe')).rejects.toThrow()
    expect(probeCalls).toBe(1)
    expect(refreshCalls).toBe(1)
  })

  it('request refresh mang REFRESH token, không phải access token', async () => {
    setAuthTokens('token-cu', 'refresh-rieng')
    let sentToRefresh: string | null = null
    worker.use(
      http.get('/api/probe', ({ request }) =>
        request.headers.get('Authorization') === 'Bearer token-moi'
          ? HttpResponse.json({ ok: true })
          : HttpResponse.json({ code: 'UNAUTHORIZED', message: 'x' }, { status: 401 })
      ),
      http.post('/api/auth/refresh', ({ request }) => {
        sentToRefresh = request.headers.get('Authorization')
        return HttpResponse.json({ accessToken: 'token-moi', refreshToken: 'refresh-moi' })
      })
    )
    await api.get('/probe')
    // Interceptor không được ghi đè header mà caller đã đặt.
    expect(sentToRefresh).toBe('Bearer refresh-rieng')
  })

  it('không refresh khi chính request refresh trả 401', async () => {
    setAuthTokens('token-cu', 'refresh-die')
    let refreshCalls = 0
    worker.use(
      http.post('/api/auth/refresh', () => {
        refreshCalls += 1
        return HttpResponse.json({ code: 'UNAUTHORIZED', message: 'x' }, { status: 401 })
      })
    )
    await expect(api.post('/auth/refresh')).rejects.toThrow()
    expect(refreshCalls).toBe(1)
  })
})
