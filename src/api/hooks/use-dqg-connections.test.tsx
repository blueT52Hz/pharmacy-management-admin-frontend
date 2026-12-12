import { afterEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, type AxiosResponse } from 'axios'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

// `@/api/client` đã được test-setup (MSW handlers) nạp trước file test nên `vi.mock` không có tác dụng ở browser
// mode: giả lập bằng spyOn lên instance `api`.
import { api } from '@/api/client'
import { useUpdateDqgChainAccount } from './use-dqg-connections'

function Save() {
  const m = useUpdateDqgChainAccount()
  return (
    <button onClick={() => m.mutate({ username: 'a', password: 'b', mode: 'password' }, { onError: () => {} })}>
      save
    </button>
  )
}

async function run(rejection: unknown) {
  vi.spyOn(api, 'put').mockRejectedValue(rejection)
  const client = new QueryClient()
  const spy = vi.spyOn(client, 'invalidateQueries')
  const s = await render(
    <QueryClientProvider client={client}>
      <Save />
    </QueryClientProvider>
  )
  await userEvent.click(s.getByRole('button', { name: 'save' }))
  return spy
}

describe('useUpdateDqgChainAccount onError', () => {
  afterEach(() => vi.restoreAllMocks())

  it('lỗi có code BE (vd 1629) → tải lại danh sách kết nối', async () => {
    const err = new AxiosError('x', undefined, undefined, undefined, {
      status: 422,
      data: { code: 'DQG_CHAIN_USERNAME_MISMATCH', message: 'khác tên' },
    } as AxiosResponse)
    const spy = await run(err)
    await vi.waitFor(() => expect(spy).toHaveBeenCalled())
    expect(spy.mock.calls.some(([f]) => JSON.stringify(f?.queryKey).includes('connections'))).toBe(true)
  })

  it('lỗi mạng (không có code BE) → không tải lại', async () => {
    const spy = await run(new Error('network'))
    await new Promise((r) => setTimeout(r, 100))
    expect(spy).not.toHaveBeenCalled()
  })
})
