import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { useBranchStore } from '@/stores/branch-store'
import { SidebarProvider } from '@/components/ui/sidebar'
import { BRANCHES, setScope } from '@/components/chain-view/chain-view-test-utils'
import { useRegisterUnsaved } from '@/components/chain-view/unsaved-changes'
import { TeamSwitcher } from './team-switcher'

vi.mock('@/api/hooks/use-branches', () => ({
  useWorkingBranches: () => ({ data: BRANCHES, isError: false, isLoading: false, branches: BRANCHES }),
  useBranches: () => ({ data: BRANCHES }),
}))

function Dirty() {
  useRegisterUnsaved(true)
  return null
}

const renderSwitcher = (dirty = false) =>
  render(
    <SidebarProvider>
      {dirty && <Dirty />}
      <TeamSwitcher />
    </SidebarProvider>
  )

describe('TeamSwitcher — Toàn chuỗi', () => {
  it('vai trò toàn chuỗi: có mục "Toàn chuỗi" đầu menu; chọn → bật, giữ chi nhánh làm việc', async () => {
    setScope({ scope: 'ALL', chain: false })
    const s = await renderSwitcher()
    await userEvent.click(s.getByTestId('branch-switcher'))
    await expect.element(s.getByText('Xem dữ liệu mọi chi nhánh')).toBeInTheDocument()
    await userEvent.click(s.getByTestId('chain-view-option'))
    expect(useBranchStore.getState().viewAll).toBe(true)
    expect(useBranchStore.getState().selectedBranchId).toBe('b1')
    await expect.element(s.getByTestId('chain-view-label')).toHaveTextContent('Toàn chuỗi2 chi nhánh')
  })

  it('vai trò phạm vi chi nhánh: không có mục "Toàn chuỗi"', async () => {
    setScope({ scope: 'BRANCH', chain: false })
    const s = await renderSwitcher()
    await userEvent.click(s.getByTestId('branch-switcher'))
    await expect.element(s.getByText('Chi nhánh 2')).toBeInTheDocument()
    expect(s.getByTestId('chain-view-option').query()).toBeNull()
  })

  it('màn có thay đổi chưa lưu → hỏi xác nhận trước khi sang Toàn chuỗi', async () => {
    setScope({ scope: 'ALL', chain: false })
    const s = await renderSwitcher(true)
    await userEvent.click(s.getByTestId('branch-switcher'))
    await userEvent.click(s.getByTestId('chain-view-option'))
    await expect.element(s.getByText('Chuyển sang Toàn chuỗi khi chưa lưu?')).toBeInTheDocument()
    expect(useBranchStore.getState().viewAll).toBe(false)
    await userEvent.click(s.getByRole('button', { name: 'Chuyển Toàn chuỗi' }))
    expect(useBranchStore.getState().viewAll).toBe(true)
  })

  it('đang Toàn chuỗi: chọn chi nhánh → tắt Toàn chuỗi', async () => {
    setScope({ scope: 'ALL', chain: true })
    const s = await renderSwitcher()
    await userEvent.click(s.getByTestId('branch-switcher'))
    await userEvent.click(s.getByText('Chi nhánh 2'))
    expect(useBranchStore.getState().viewAll).toBe(false)
    expect(useBranchStore.getState().selectedBranchId).toBe('b2')
  })
})
