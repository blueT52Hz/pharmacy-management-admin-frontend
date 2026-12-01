import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import type { DqgBranchConnection, DqgConnectionList } from '@/api/contract'

const h = vi.hoisted(() => ({ connectMutate: vi.fn() }))

vi.mock('@/api/hooks/use-dqg-connections', () => ({
  useConnectDqgBranch: () => ({ mutate: h.connectMutate, isPending: false }),
  useDisconnectDqgBranch: () => ({ mutate: vi.fn(), isPending: false }),
}))
vi.mock('@/hooks/use-can', () => ({ useCan: () => true }))
vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<object>()),
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}))

import { DqgChainAccountLine } from './components/dqg-chain-account-line'
import { DqgConnectDialog } from './components/dqg-connect-dialog'
import { DqgConnectionsTable } from './components/dqg-connections-table'

const account = {
  usernameMasked: '01******43', connectedAt: '2026-10-01T00:00:00.000Z', branchCount: 1, status: 'ACTIVE' as const, lastLoginError: null,
}
const row = (over: Partial<DqgBranchConnection> = {}): DqgBranchConnection => ({
  branchId: 'b2', branchName: 'Chi nhánh 2', status: 'not_connected', errorCount: 0, openingLotCount: 0, ...over,
})
const data = (over: Partial<DqgConnectionList> = {}): DqgConnectionList => ({
  items: [row(), row({ branchId: 'b1', branchName: 'Chi nhánh 1', status: 'connected', connectionType: 'chain', practiceLicenseCode: 'G1' })],
  chainAccount: account, unmappedDrugCount: 0, canManage: true, ...over,
})

describe('DqgConnectionsTable', () => {
  beforeEach(() => vi.clearAllMocks())

  it('canManage false: không có nút thao tác, có chú thích', async () => {
    const s = await render(<DqgConnectionsTable data={data({ canManage: false })} isLoading={false} />)
    await expect.element(s.getByText('Chi nhánh 2')).toBeInTheDocument()
    expect(s.getByRole('button', { name: 'Kết nối', exact: true }).query()).toBeNull()
    expect(s.getByRole('button', { name: 'Sửa thiết lập' }).query()).toBeNull()
    expect(s.getByRole('button', { name: 'Huỷ kết nối' }).query()).toBeNull()
    await expect.element(s.getByText('Chỉ Quản trị toàn hệ thống được kết nối/sửa.')).toBeInTheDocument()
  })

  it('canManage true: đủ nút thao tác', async () => {
    const s = await render(<DqgConnectionsTable data={data()} isLoading={false} />)
    await expect.element(s.getByRole('button', { name: 'Kết nối', exact: true })).toBeEnabled()
    await expect.element(s.getByRole('button', { name: 'Sửa thiết lập' })).toBeInTheDocument()
    await expect.element(s.getByRole('button', { name: 'Huỷ kết nối' })).toBeInTheDocument()
  })

  it('chưa có tài khoản chuỗi: nút Kết nối bị khoá', async () => {
    const s = await render(<DqgConnectionsTable data={data({ chainAccount: null })} isLoading={false} />)
    await expect.element(s.getByRole('button', { name: 'Kết nối', exact: true })).toBeDisabled()
  })
})

describe('DqgChainAccountLine', () => {
  it('có username đầy đủ thì hiện tên đầy đủ, không có thì hiện tên che', async () => {
    const s = await render(<DqgChainAccountLine account={{ ...account, username: '0112345643' }} canOpenSettings />)
    await expect.element(s.getByText('0112345643')).toBeInTheDocument()
    await s.rerender(<DqgChainAccountLine account={account} canOpenSettings />)
    await expect.element(s.getByText('01******43')).toBeInTheDocument()
  })

  it('bình thường: khung nổi bật + nút; không quyền thì chỉ hiện tên', async () => {
    const s = await render(<DqgChainAccountLine account={account} canOpenSettings />)
    await expect.element(s.getByText('Tài khoản CSDL Dược của chuỗi')).toBeInTheDocument()
    await expect.element(s.getByRole('link', { name: 'Quản lý trong Cài đặt' })).toHaveAttribute('href', '/settings/dqg')
    expect(s.getByRole('alert').query()).toBeNull()
    await s.rerender(<DqgChainAccountLine account={account} canOpenSettings={false} />)
    expect(s.getByRole('link', { name: 'Quản lý trong Cài đặt' }).query()).toBeNull()
    await expect.element(s.getByText('01******43')).toBeInTheDocument()
  })

  it('chưa có tài khoản: cảnh báo amber + link; không quyền thì ẩn link', async () => {
    const s = await render(<DqgChainAccountLine account={null} canOpenSettings />)
    await expect.element(s.getByRole('alert')).toHaveTextContent('Chưa có tài khoản CSDL Dược của chuỗi, vào Cài đặt để nhập.')
    await expect.element(s.getByRole('alert')).toHaveClass('bg-amber-500/10')
    await expect.element(s.getByRole('link', { name: 'Quản lý trong Cài đặt' })).toBeInTheDocument()
    await s.rerender(<DqgChainAccountLine account={null} canOpenSettings={false} />)
    await expect.element(s.getByRole('alert')).toHaveTextContent('liên hệ Quản trị toàn hệ thống')
    expect(s.getByRole('link', { name: 'Quản lý trong Cài đặt' }).query()).toBeNull()
  })

  it('đăng nhập lỗi: cảnh báo đỏ kèm lỗi + link', async () => {
    const failed = { ...account, status: 'LOGIN_FAILED' as const, lastLoginError: 'Sai mật khẩu' }
    const s = await render(<DqgChainAccountLine account={failed} canOpenSettings />)
    await expect.element(s.getByRole('alert')).toHaveTextContent('Tài khoản chuỗi đăng nhập lỗi, phiếu liên thông sẽ không gửi được.')
    await expect.element(s.getByText('Sai mật khẩu')).toBeInTheDocument()
    await expect.element(s.getByRole('alert')).toHaveClass('text-destructive')
    await expect.element(s.getByRole('link', { name: 'Quản lý trong Cài đặt' })).toBeInTheDocument()
  })
})

describe('DqgConnectDialog', () => {
  it('không còn ô tài khoản/mật khẩu; payload không có username/password', async () => {
    const s = await render(
      <DqgConnectDialog row={row()} chainAccount={account} onOpenChange={vi.fn()} onConnected={vi.fn()} />
    )
    expect(s.getByLabelText('Tên đăng nhập (mã số thuế)').query()).toBeNull()
    expect(s.getByLabelText('Mật khẩu', { exact: true }).query()).toBeNull()
    expect(s.getByRole('button', { name: 'Thay đổi' }).query()).toBeNull()
    await expect.element(s.getByText('01******43')).toBeInTheDocument()
    await userEvent.fill(s.getByLabelText('Số GCN đủ điều kiện kinh doanh dược'), 'GCN-1')
    await userEvent.fill(s.getByLabelText(/Mã chi nhánh trên CSDL Dược/), 'CN02')
    await userEvent.click(s.getByRole('button', { name: 'Kết nối', exact: true }))
    await vi.waitFor(() => expect(h.connectMutate).toHaveBeenCalledOnce())
    const sent = h.connectMutate.mock.calls[0][0].input
    expect(sent).toEqual({
      connectionType: 'chain', storeId: 'CN02', practiceLicenseCode: 'GCN-1', pushOpeningBalance: false,
    })
    expect(sent).not.toHaveProperty('username')
    expect(sent).not.toHaveProperty('password')
  })
})
