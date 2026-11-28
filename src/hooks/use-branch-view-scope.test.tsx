import { describe, expect, it } from 'vitest'
import { renderHook } from 'vitest-browser-react'
import { useBranchStore } from '@/stores/branch-store'
import { setScope } from '@/components/chain-view/chain-view-test-utils'
import { useBranchViewScope } from './use-branch-view-scope'

describe('useBranchViewScope', () => {
  it('chi nhánh làm việc → { branchId, ready: true }', async () => {
    setScope({ scope: 'ALL', chain: false, branch: 'b2' })
    const { result } = await renderHook(() => useBranchViewScope())
    expect(result.current).toEqual({ branchId: 'b2', ready: true })
  })

  it('chưa chọn chi nhánh → ready false (không ngầm gọi toàn chuỗi)', async () => {
    setScope({ scope: 'ALL', chain: false })
    useBranchStore.setState({ selectedBranchId: null })
    const { result } = await renderHook(() => useBranchViewScope())
    expect(result.current).toEqual({ branchId: null, ready: false })
  })

  it('Toàn chuỗi → { branchId: null, ready: true }', async () => {
    setScope({ scope: 'ALL', chain: true })
    const { result } = await renderHook(() => useBranchViewScope())
    expect(result.current).toEqual({ branchId: null, ready: true })
  })

  it('cờ Toàn chuỗi nhưng phạm vi chi nhánh → vẫn là chi nhánh làm việc', async () => {
    setScope({ scope: 'BRANCH', chain: true })
    const { result } = await renderHook(() => useBranchViewScope())
    expect(result.current).toEqual({ branchId: 'b1', ready: true })
  })
})
