import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

const h = vi.hoisted(() => ({ perms: new Set<string>(), scan: vi.fn() }))

vi.mock('@/api/hooks/use-dqg', () => ({
  KEY_TRANSACTIONS: ['dqg-transactions'],
  KEY_STATUS: ['dqg-status'],
  useCheckDqgBatch: () => ({ mutate: vi.fn(), isPending: false }),
  useSendDqgBatch: () => ({ mutate: vi.fn(), isPending: false }),
  useDqgTransactions: () => ({ data: { total: 0 } }),
  useScanDqgTransactions: () => ({ mutate: h.scan, isPending: false }),
}))
vi.mock('@/hooks/use-can', () => ({ useCan: (p: string) => h.perms.has(p) }))
vi.mock('@tanstack/react-router', async (orig) => ({ ...(await orig<object>()), useNavigate: () => vi.fn() }))
vi.mock('@tanstack/react-query', async (orig) => ({
  ...(await orig<object>()),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}))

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

  it('chỉ có dqg:connect (không có dqg:read): không gọi quét', async () => {
    h.perms = new Set(['dqg:connect'])
    const s = await render(<DqgQueueActions selectedIds={[]} onSent={vi.fn()} />)
    await userEvent.click(s.getByRole('button', { name: /Làm mới/ }))
    expect(h.scan).not.toHaveBeenCalled()
  })
})
