import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import type { AuthSession } from '@/api/contract'
import { worker } from '@/mocks/browser'
import { formatLastActive } from '@/lib/format-display'
import { SessionsCard } from './sessions-card'

const h = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
  endSession: vi.fn(async () => {}),
}))
vi.mock('sonner', () => ({ toast: h.toast }))
// Kết thúc phiên (điều hướng + xoá store) đã có test riêng ở sign-out-dialog; ở đây chỉ kiểm có gọi.
vi.mock('./use-end-session', () => ({ useEndSession: () => h.endSession }))

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString()

const SESSIONS: AuthSession[] = [
  {
    sid: 'sid-this',
    device: 'Chrome · Linux',
    userAgent: 'Mozilla/5.0 Chrome',
    ip: '127.0.0.1',
    createdAt: minutesAgo(10),
    lastUsedAt: minutesAgo(0),
    expiresAt: minutesAgo(-60 * 24),
    current: true,
  },
  {
    sid: 'sid-phone',
    device: 'Safari · iOS',
    userAgent: null,
    ip: '113.161.42.7',
    createdAt: minutesAgo(60 * 26),
    lastUsedAt: minutesAgo(45),
    expiresAt: minutesAgo(-60 * 24),
    current: false,
  },
]

function setup(onDelete: (sid: string) => Response) {
  let rows = [...SESSIONS]
  const deleted: string[] = []
  let listCalls = 0
  worker.use(
    http.get('/api/auth/sessions', () => {
      listCalls += 1
      return HttpResponse.json(rows)
    }),
    http.delete('/api/auth/sessions/:sid', ({ params }) => {
      const sid = String(params.sid)
      deleted.push(sid)
      const res = onDelete(sid)
      rows = rows.filter((r) => r.sid !== sid)
      return res
    })
  )
  return { deleted, listCalls: () => listCalls }
}

const renderCard = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SessionsCard />
    </QueryClientProvider>
  )

describe('SessionsCard — thiết bị đang đăng nhập', () => {
  beforeEach(() => vi.clearAllMocks())

  it('liệt kê phiên, đếm x/5, gắn nhãn "Thiết bị này" đúng phiên hiện tại', async () => {
    setup(() => HttpResponse.json({ success: true }))
    const s = await renderCard()
    await expect.element(s.getByText('2/5 thiết bị')).toBeVisible()
    const rows = s.getByTestId('auth-session-row')
    expect(rows.elements()).toHaveLength(2)
    await expect.element(rows.nth(0).getByText('Chrome · Linux')).toBeVisible()
    await expect.element(rows.nth(0).getByText('Thiết bị này')).toBeVisible()
    await expect.element(rows.nth(1).getByText('Safari · iOS')).toBeVisible()
    expect(rows.nth(1).getByText('Thiết bị này').elements()).toHaveLength(0)
    await expect.element(rows.nth(1).getByText(/IP 113\.161\.42\.7/)).toBeVisible()
  })

  it('đăng xuất thiết bị khác: xác nhận → DELETE đúng sid, tải lại danh sách, không kết thúc phiên này', async () => {
    const api = setup(() => HttpResponse.json({ success: true }))
    const s = await renderCard()
    const rows = s.getByTestId('auth-session-row')
    await userEvent.click(rows.nth(1).getByRole('button', { name: 'Đăng xuất' }))
    const dialog = s.getByRole('alertdialog')
    await expect.element(dialog.getByText(/Safari · iOS/)).toBeVisible()
    await userEvent.click(dialog.getByRole('button', { name: 'Đăng xuất' }))

    await vi.waitFor(() => expect(api.deleted).toEqual(['sid-phone']))
    await vi.waitFor(() => expect(h.toast.success).toHaveBeenCalledWith('Đã đăng xuất thiết bị'))
    await expect.element(s.getByText('1/5 thiết bị')).toBeVisible()
    expect(api.listCalls()).toBeGreaterThanOrEqual(2)
    expect(h.endSession).not.toHaveBeenCalled()
  })

  it('404 SESSION_NOT_FOUND → báo "Thiết bị đã đăng xuất" và tải lại danh sách', async () => {
    const api = setup(() =>
      HttpResponse.json({ code: 'SESSION_NOT_FOUND', message: 'Không tìm thấy phiên đăng nhập' }, { status: 404 })
    )
    const s = await renderCard()
    await userEvent.click(s.getByTestId('auth-session-row').nth(1).getByRole('button', { name: 'Đăng xuất' }))
    await userEvent.click(s.getByRole('alertdialog').getByRole('button', { name: 'Đăng xuất' }))

    await vi.waitFor(() => expect(h.toast.info).toHaveBeenCalledWith('Thiết bị đã đăng xuất'))
    expect(h.toast.error).not.toHaveBeenCalled()
    await expect.element(s.getByText('1/5 thiết bị')).toBeVisible()
    expect(api.listCalls()).toBeGreaterThanOrEqual(2)
  })

  it('404 theo mã số BE (envelope lỗi chưa đổi tên) cũng hiểu là đã đăng xuất', async () => {
    setup(() => HttpResponse.json({ message: 'Không tìm thấy phiên đăng nhập', errorCode: 1304 }, { status: 404 }))
    const s = await renderCard()
    await userEvent.click(s.getByTestId('auth-session-row').nth(1).getByRole('button', { name: 'Đăng xuất' }))
    await userEvent.click(s.getByRole('alertdialog').getByRole('button', { name: 'Đăng xuất' }))
    await vi.waitFor(() => expect(h.toast.info).toHaveBeenCalledWith('Thiết bị đã đăng xuất'))
  })

  it.each([1, 0])('429 (BE throttle) → báo thao tác quá nhanh, không coi là đã đăng xuất (hàng %i)', async (row) => {
    setup(() => HttpResponse.json({ message: 'Too Many Requests', errorCode: 1008 }, { status: 429 }))
    const s = await renderCard()
    await userEvent.click(s.getByTestId('auth-session-row').nth(row).getByRole('button', { name: 'Đăng xuất' }))
    await userEvent.click(s.getByRole('alertdialog').getByRole('button', { name: 'Đăng xuất' }))

    await vi.waitFor(() => expect(h.toast.error).toHaveBeenCalledWith('Thao tác quá nhanh, thử lại sau'))
    expect(h.toast.info).not.toHaveBeenCalled()
    expect(h.toast.success).not.toHaveBeenCalled()
    expect(h.endSession).not.toHaveBeenCalled()
  })

  it('tải danh sách bị 429 → báo thao tác quá nhanh kèm nút thử lại', async () => {
    worker.use(http.get('/api/auth/sessions', () => HttpResponse.json({ message: 'Too Many Requests' }, { status: 429 })))
    const s = await renderCard()
    await expect.element(s.getByText('Thao tác quá nhanh, thử lại sau.')).toBeVisible()
    await expect.element(s.getByRole('button', { name: 'Thử lại' })).toBeVisible()
  })

  it('đăng xuất chính thiết bị này → kết thúc phiên như Đăng xuất', async () => {
    const api = setup(() => HttpResponse.json({ success: true }))
    const s = await renderCard()
    await userEvent.click(s.getByTestId('auth-session-row').nth(0).getByRole('button', { name: 'Đăng xuất' }))
    const dialog = s.getByRole('alertdialog')
    await expect.element(dialog.getByText('Đăng xuất thiết bị này')).toBeVisible()
    await userEvent.click(dialog.getByRole('button', { name: 'Đăng xuất' }))

    await vi.waitFor(() => expect(h.endSession).toHaveBeenCalledOnce())
    expect(api.deleted).toEqual(['sid-this'])
    // Phiên đã chết: không tải lại danh sách (chỉ dính 401).
    expect(api.listCalls()).toBe(1)
  })

  it('huỷ xác nhận thì không gọi DELETE', async () => {
    const api = setup(() => HttpResponse.json({ success: true }))
    const s = await renderCard()
    await userEvent.click(s.getByTestId('auth-session-row').nth(1).getByRole('button', { name: 'Đăng xuất' }))
    await userEvent.click(s.getByRole('alertdialog').getByRole('button', { name: /^Huỷ$/ }))
    expect(api.deleted).toEqual([])
  })
})

describe('formatLastActive', () => {
  const now = Date.parse('2026-12-02T10:00:00Z')
  it('dưới 1 phút là "Vừa xong", còn lại dạng tương đối', () => {
    expect(formatLastActive('2026-12-02T09:59:30Z', now)).toBe('Vừa xong')
    expect(formatLastActive('2026-12-02T09:55:00Z', now)).toMatch(/phút trước$/)
    expect(formatLastActive('khong-phai-ngay', now)).toBe('-')
  })
})
