import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

const h = vi.hoisted(() => ({ perms: new Set<string>(), scan: vi.fn() }))

vi.mock('@/api/hooks/use-dqg', () => ({
  useCheckDqgBatch: () => ({ mutate: vi.fn(), isPending: false }),
  useSendDqgBatch: () => ({ mutate: vi.fn(), isPending: false }),
  useDqgTransactions: () => ({ data: { total: 0 } }),
  useScanDqgTransactions: () => ({ mutate: h.scan, isPending: false }),
}))
vi.mock('@/hooks/use-can', () => ({ useCan: (p: string) => h.perms.has(p) }))
vi.mock('@tanstack/react-router', async (orig) => ({ ...(await orig<object>()), useNavigate: () => vi.fn() }))

import { DqgQueueActions } from './dqg-queue-actions'

describe('DqgQueueActions - nút Làm mới', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    h.perms = new Set()
  })

  it('chỉ có dqg:read: Làm mới gọi quét', async () => {
    h.perms = new Set(['dqg:read'])
    const s = await render(<DqgQueueActions selectedIds={[]} onSent={vi.fn()} />)
    await userEvent.click(s.getByRole('button', { name: /Làm mới/ }))
    expect(h.scan).toHaveBeenCalledOnce()
  })

  it('chỉ có dqg:read (+ dqg:write ghép mã): không có nút Gửi và Kiểm tra', async () => {
    h.perms = new Set(['dqg:read', 'dqg:write'])
    const s = await render(<DqgQueueActions selectedIds={[]} onSent={vi.fn()} />)
    expect(s.getByRole('button', { name: /Gửi/ }).query()).toBeNull()
    expect(s.getByRole('button', { name: /Kiểm tra tất cả/ }).query()).toBeNull()
    await expect.element(s.getByRole('button', { name: /Làm mới/ })).toBeInTheDocument()
  })

  it('có dqg:send: hiện Gửi và Kiểm tra tất cả phiếu đang chờ', async () => {
    h.perms = new Set(['dqg:read', 'dqg:send'])
    const s = await render(<DqgQueueActions selectedIds={[]} onSent={vi.fn()} />)
    await expect.element(s.getByRole('button', { name: /Gửi đã chọn/ })).toBeInTheDocument()
    await expect.element(s.getByRole('button', { name: /Kiểm tra tất cả/ })).toBeInTheDocument()
  })
})
