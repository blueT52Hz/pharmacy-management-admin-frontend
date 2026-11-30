import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { useBranchStore } from '@/stores/branch-store'
import { SidebarProvider } from '@/components/ui/sidebar'
import {
  BRANCHES,
  setScope,
} from '@/components/chain-view/chain-view-test-utils'
import { useRegisterUnsaved } from '@/components/chain-view/unsaved-changes'
import { TeamSwitcher } from './team-switcher'

// b1 đã kết nối, b2 chưa, b3 không có dữ liệu (undefined).
const LIST = [
  { ...BRANCHES[0], dqgConnected: true },
  { ...BRANCHES[1], dqgConnected: false },
  { id: 'b3', code: 'CN003', name: 'Chi nhánh 3', status: 'ACTIVE' },
]

vi.mock('@/api/hooks/use-branches', () => ({
  useWorkingBranches: () => ({
    data: LIST,
    isError: false,
    isLoading: false,
    branches: LIST,
  }),
  useBranches: () => ({ data: LIST }),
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
    await expect
      .element(s.getByText('Xem dữ liệu mọi chi nhánh'))
      .toBeInTheDocument()
    await userEvent.click(s.getByTestId('chain-view-option'))
    expect(useBranchStore.getState().viewAll).toBe(true)
    expect(useBranchStore.getState().selectedBranchId).toBe('b1')
    await expect
      .element(s.getByTestId('chain-view-label'))
      .toHaveTextContent('Toàn chuỗi3 chi nhánh')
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
    await expect
      .element(s.getByText('Chuyển sang Toàn chuỗi khi chưa lưu?'))
      .toBeInTheDocument()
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

describe('TeamSwitcher — trạng thái CSDL Dược', () => {
  it('menu: true → "Đã kết nối", false → "Chưa kết nối", undefined → không có dòng trạng thái', async () => {
    setScope({ scope: 'ALL', chain: false })
    const s = await renderSwitcher()
    await userEvent.click(s.getByTestId('branch-switcher'))
    const options = s.getByTestId('branch-option').elements()
    expect(options).toHaveLength(3)
    expect(options[0].textContent).toContain('Đã kết nối CSDL Dược')
    expect(options[0].textContent).not.toContain('Chưa kết nối')
    expect(options[1].textContent).toContain('Chưa kết nối CSDL Dược')
    expect(options[2].textContent).not.toContain('kết nối CSDL Dược')
    const rows = s.getByTestId('dqg-status').elements()
    expect(rows).toHaveLength(2)
    expect(rows[0].getAttribute('data-state')).toBe('connected')
    expect(rows[1].getAttribute('data-state')).toBe('not-connected')
  })

  it('ô đang chọn hiện đúng trạng thái, kể cả không mở menu; undefined thì không hiện', async () => {
    setScope({ scope: 'BRANCH', chain: false, branch: 'b2' })
    const s = await renderSwitcher()
    const el = s.getByTestId('active-dqg-status')
    await expect.element(el).toHaveTextContent('Chưa kết nối CSDL Dược')
    await expect.element(el).toHaveAttribute('data-state', 'not-connected')
    await s.unmount()
    setScope({ scope: 'BRANCH', chain: false, branch: 'b1' })
    const connected = await renderSwitcher()
    const el1 = connected.getByTestId('active-dqg-status')
    await expect.element(el1).toHaveTextContent('Đã kết nối CSDL Dược')
    await expect.element(el1).toHaveAttribute('data-state', 'connected')
    await connected.unmount()
    setScope({ scope: 'BRANCH', chain: false, branch: 'b3' })
    const none = await renderSwitcher()
    expect(none.getByTestId('active-dqg-status').query()).toBeNull()
  })

  it('chế độ Toàn chuỗi: không hiện trạng thái ở ô đang chọn', async () => {
    setScope({ scope: 'ALL', chain: true, branch: 'b2' })
    const s = await renderSwitcher()
    await expect.element(s.getByTestId('chain-view-label')).toBeInTheDocument()
    expect(s.getByTestId('active-dqg-status').query()).toBeNull()
  })
})
