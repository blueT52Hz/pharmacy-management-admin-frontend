import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { useAuthStore } from '@/stores/auth-store'
import { useBranchStore } from '@/stores/branch-store'
import { BRANCHES, setScope } from '@/components/chain-view/chain-view-test-utils'
import { DebtBranchSelect } from './debt-branch-select'

vi.mock('@/api/hooks/use-branches', () => ({ useBranches: () => ({ data: BRANCHES }) }))

afterEach(() => {
  useBranchStore.setState({ selectedBranchId: null, viewAll: false, viewAllUserId: null })
  useAuthStore.setState((s) => ({ auth: { ...s.auth, session: null } }))
})

describe('DebtBranchSelect — chi nhánh ghi phiếu chi / điều chỉnh nợ', () => {
  it('chi nhánh làm việc → tự chọn chi nhánh đó', async () => {
    setScope({ scope: 'ALL', chain: false, branch: 'b2' })
    const onChange = vi.fn()
    await render(<DebtBranchSelect value={null} onChange={onChange} />)
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith('b2'))
  })

  it('Toàn chuỗi → KHÔNG tự chọn chi nhánh làm việc (bắt chọn tay)', async () => {
    setScope({ scope: 'ALL', chain: true, branch: 'b2' })
    const onChange = vi.fn()
    const s = await render(<DebtBranchSelect value={null} onChange={onChange} />)
    await expect.element(s.getByText('Chọn chi nhánh')).toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
  })
})
