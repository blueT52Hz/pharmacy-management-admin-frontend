import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { useBranchStore } from '@/stores/branch-store'
import { ChainViewGate } from './chain-view-gate'
import { BRANCHES, setScope } from './chain-view-test-utils'

let routeId = '/_authenticated/pos/'
vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    useMatches: ({ select }: { select: (ms: { routeId: string }[]) => unknown }) => select([{ routeId: '__root__' }, { routeId }]),
  }
})
vi.mock('@/api/hooks/use-branches', () => ({
  useWorkingBranches: () => ({ data: BRANCHES, isError: false, isLoading: false, branches: BRANCHES }),
  useBranches: () => ({ data: BRANCHES }),
}))

const Screen = () => <p>Màn bên dưới</p>

describe('ChainViewGate', () => {
  beforeEach(() => {
    routeId = '/_authenticated/pos/'
  })

  it('không ở Toàn chuỗi → render màn bình thường', async () => {
    setScope({ scope: 'ALL', chain: false })
    const s = await render(<ChainViewGate><Screen /></ChainViewGate>)
    await expect.element(s.getByText('Màn bên dưới')).toBeInTheDocument()
  })

  it('Toàn chuỗi + màn ngoài danh sách (POS) → thẻ chọn chi nhánh, KHÔNG render màn', async () => {
    setScope({ scope: 'ALL', chain: true })
    const s = await render(<ChainViewGate><Screen /></ChainViewGate>)
    await expect.element(s.getByText('Màn này làm việc trên một chi nhánh')).toBeInTheDocument()
    expect(s.getByText('Màn bên dưới').query()).toBeNull()
  })

  it('Toàn chuỗi + màn trong danh sách (Nhà sản xuất) → render màn', async () => {
    routeId = '/_authenticated/manufacturers/'
    setScope({ scope: 'ALL', chain: true })
    const s = await render(<ChainViewGate><Screen /></ChainViewGate>)
    await expect.element(s.getByText('Màn bên dưới')).toBeInTheDocument()
  })

  it('cờ Toàn chuỗi còn sót nhưng tài khoản phạm vi chi nhánh → không chặn', async () => {
    setScope({ scope: 'BRANCH', chain: true })
    const s = await render(<ChainViewGate><Screen /></ChainViewGate>)
    await expect.element(s.getByText('Màn bên dưới')).toBeInTheDocument()
  })

  it('chọn chi nhánh ở thẻ → tắt Toàn chuỗi, đặt chi nhánh làm việc, màn hiện lại', async () => {
    setScope({ scope: 'ALL', chain: true })
    const s = await render(<ChainViewGate><Screen /></ChainViewGate>)
    await userEvent.click(s.getByText('Chi nhánh 2'))
    await expect.element(s.getByText('Màn bên dưới')).toBeInTheDocument()
    expect(useBranchStore.getState().viewAll).toBe(false)
    expect(useBranchStore.getState().selectedBranchId).toBe('b2')
  })
})
