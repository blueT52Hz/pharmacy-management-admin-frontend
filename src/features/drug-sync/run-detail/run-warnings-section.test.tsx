import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import type { DrugSyncRun } from '@/api/hooks/use-drug-sync'
import { RunWarningsSection } from './run-warnings-section'

const hook = vi.fn()
vi.mock('@/api/hooks/use-drug-sync', async (orig) => ({
  ...(await orig<typeof import('@/api/hooks/use-drug-sync')>()),
  useDrugSyncRunWarnings: (...a: unknown[]) => hook(...a),
}))

const run = (x: Partial<DrugSyncRun> = {}) =>
  ({
    id: 'r1',
    status: 'SUCCEEDED',
    warnings: [],
    warningCount: 300,
    duplicates: 0,
    ...x,
  }) as unknown as DrugSyncRun
const res = (extra: Record<string, unknown> = {}) => ({
  data: {
    hits: [{ id: 'w1', message: 'Cảnh báo một' }],
    total: 200,
    totalPages: 10,
    page: 1,
    limit: 20,
    ...extra,
  },
  isLoading: false,
  isFetching: false,
  error: null,
})

beforeEach(() => hook.mockReset().mockReturnValue(res()))

describe('RunWarningsSection', () => {
  it('ghi chú đợt cũ khi total < warningCount và đã kết thúc', async () => {
    const s = await render(<RunWarningsSection run={run()} />)
    await expect
      .element(s.getByText(/Đợt cũ chỉ lưu 200 cảnh báo đầu/))
      .toBeVisible()
  })
  it('đang chạy: không hiện ghi chú', async () => {
    const s = await render(
      <RunWarningsSection run={run({ status: 'APPLYING' })} />
    )
    await expect.element(s.getByText('Cảnh báo một')).toBeVisible()
    expect(s.container.textContent).not.toContain('Đợt cũ chỉ lưu')
  })
  it('tìm kiếm gọi với search và về trang 1', async () => {
    const s = await render(<RunWarningsSection run={run()} />)
    await s.getByRole('button', { name: 'Sau' }).click()
    await expect.element(s.getByText('Trang 2 / 10')).toBeVisible()
    await userEvent.fill(s.getByLabelText('Tìm cảnh báo'), 'abc')
    await expect
      .poll(() => hook.mock.calls[hook.mock.calls.length - 1]?.[1])
      .toMatchObject({ page: 1, search: 'abc' })
  })
  it('lỗi và rỗng', async () => {
    hook.mockReturnValue({ ...res(), data: undefined, error: new Error('x') })
    const e = await render(<RunWarningsSection run={run()} />)
    await expect.element(e.getByText(/Không tải được cảnh báo|x/)).toBeVisible()
    await e.unmount()
    const z = await render(
      <RunWarningsSection run={run({ warningCount: 0 })} />
    )
    await expect.element(z.getByText('Không có cảnh báo.')).toBeVisible()
  })
})
