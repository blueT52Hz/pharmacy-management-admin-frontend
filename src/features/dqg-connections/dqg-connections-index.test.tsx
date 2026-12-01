import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const h = vi.hoisted(() => ({ allBranches: true }))

vi.mock('@/api/hooks/use-dqg-connections', () => ({
  useDqgConnections: () => ({
    data: { items: [], chainAccount: null, unmappedDrugCount: 0, canManage: false },
    isLoading: false,
    error: null,
  }),
}))
vi.mock('@/hooks/use-can', () => ({
  useCan: () => true,
  useCanAccessAllBranches: () => h.allBranches,
}))
vi.mock('@/components/layout/header', () => ({ Header: () => null }))
vi.mock('@/components/layout/main', () => ({ Main: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }))
vi.mock('@/components/config-drawer', () => ({ ConfigDrawer: () => null }))
vi.mock('@/components/profile-dropdown', () => ({ ProfileDropdown: () => null }))
vi.mock('@/components/search', () => ({ Search: () => null }))
vi.mock('@/components/theme-switch', () => ({ ThemeSwitch: () => null }))
vi.mock('@/features/dqg-queue/components/dqg-mode-banner', () => ({ DqgModeBanner: () => null }))
vi.mock('./components/dqg-connections-table', () => ({ DqgConnectionsTable: () => null }))
vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<object>()),
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}))

import { DqgConnections } from '.'

describe('DqgConnections - dòng tài khoản chuỗi theo phạm vi', () => {
  beforeEach(() => {
    h.allBranches = true
  })

  it('xem được toàn chuỗi: hiện cảnh báo (chưa có tài khoản)', async () => {
    const s = await render(<DqgConnections />)
    await expect.element(s.getByText(/Chưa có tài khoản CSDL Dược của chuỗi/)).toBeInTheDocument()
  })

  it('vai trò chi nhánh: không hiện dòng, tránh báo sai "Chưa có tài khoản"', async () => {
    h.allBranches = false
    const s = await render(<DqgConnections />)
    await expect.element(s.getByText('Kết nối CSDL Dược')).toBeInTheDocument()
    expect(s.getByText(/Chưa có tài khoản CSDL Dược của chuỗi/).query()).toBeNull()
  })
})
