import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError, type AxiosResponse } from 'axios'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import type { DqgConnectionList } from '@/api/contract'

const h = vi.hoisted(() => ({
  list: undefined as unknown,
  testMutate: vi.fn(),
  saveMutate: vi.fn(),
}))

vi.mock('@/api/hooks/use-dqg-connections', () => ({
  useDqgConnections: () => ({ data: h.list, error: null }),
  useTestDqgChainLogin: () => ({ mutate: h.testMutate, isPending: false }),
  useUpdateDqgChainAccount: () => ({ mutate: h.saveMutate, isPending: false }),
}))
vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<object>()),
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}))

import { DqgChainAccountSection } from './dqg-chain-account-section'

const apiErr = (code: string, message: string) =>
  new AxiosError(message, undefined, undefined, undefined, { status: 422, data: { code, message } } as AxiosResponse)

const account = {
  usernameMasked: '01******43',
  connectedAt: '2026-10-01T00:00:00.000Z',
  branchCount: 3,
  status: 'ACTIVE' as const,
  lastLoginError: null,
}
const list = (over: Partial<DqgConnectionList>): DqgConnectionList => ({
  items: [], chainAccount: null, unmappedDrugCount: 0, canManage: false, ...over,
})

describe('DqgChainAccountSection', () => {
  beforeEach(() => vi.clearAllMocks())

  it('có tài khoản + canManage: hiện tên che, số chi nhánh, nút Thay đổi', async () => {
    h.list = list({ chainAccount: account, canManage: true })
    const s = await render(<DqgChainAccountSection />)
    await expect.element(s.getByText('01******43')).toBeInTheDocument()
    await expect.element(s.getByText('3 chi nhánh đang dùng')).toBeInTheDocument()
    await expect.element(s.getByRole('button', { name: 'Thay đổi' })).toBeInTheDocument()
  })

  it('có tài khoản, không canManage: không có nút Thay đổi', async () => {
    h.list = list({ chainAccount: account })
    const s = await render(<DqgChainAccountSection />)
    await expect.element(s.getByText('01******43')).toBeInTheDocument()
    expect(s.getByRole('button', { name: 'Thay đổi' }).query()).toBeNull()
  })

  it('đăng nhập lỗi: cảnh báo kèm lỗi gần nhất', async () => {
    h.list = list({ chainAccount: { ...account, status: 'LOGIN_FAILED', lastLoginError: 'Sai mật khẩu' }, canManage: true })
    const s = await render(<DqgChainAccountSection />)
    await expect.element(s.getByText(/Sai mật khẩu/)).toBeInTheDocument()
  })

  it('chưa có tài khoản + canManage: nút Nhập tài khoản', async () => {
    h.list = list({ canManage: true })
    const s = await render(<DqgChainAccountSection />)
    await expect.element(s.getByText('Chưa có tài khoản CSDL Dược')).toBeInTheDocument()
    await expect.element(s.getByRole('button', { name: 'Nhập tài khoản' })).toBeInTheDocument()
  })

  it('chưa có tài khoản, không canManage: dặn liên hệ Quản trị toàn hệ thống', async () => {
    h.list = list({})
    const s = await render(<DqgChainAccountSection />)
    await expect.element(s.getByText(/Liên hệ Quản trị toàn hệ thống/)).toBeInTheDocument()
    expect(s.getByRole('button', { name: 'Nhập tài khoản' }).query()).toBeNull()
  })

  describe('dialog', () => {
    const open = async (over: Partial<DqgConnectionList>) => {
      h.list = list(over)
      const s = await render(<DqgChainAccountSection />)
      await userEvent.click(s.getByRole('button', { name: /Thay đổi|Nhập tài khoản/ }))
      return s
    }
    const fill = async (s: Awaited<ReturnType<typeof open>>, user: string, pass = 'Mk@12345') => {
      await userEvent.fill(s.getByLabelText('Tên đăng nhập (mã số thuế)'), user)
      await userEvent.fill(s.getByLabelText('Mật khẩu', { exact: true }), pass)
    }

    it('kiểm tra đăng nhập thành công hiện "Đăng nhập thành công"', async () => {
      h.testMutate.mockImplementation((_v, o) => o.onSuccess())
      const s = await open({ canManage: true })
      await fill(s, '0109876543')
      await userEvent.click(s.getByRole('button', { name: 'Kiểm tra đăng nhập' }))
      expect(h.testMutate).toHaveBeenCalledWith({ username: '0109876543', password: 'Mk@12345' }, expect.anything())
      await expect.element(s.getByText('Đăng nhập thành công')).toBeInTheDocument()
    })

    it('kiểm tra đăng nhập lỗi hiện thông báo lỗi', async () => {
      h.testMutate.mockImplementation((_v, o) =>
        o.onError(apiErr('DQG_LOGIN_FAILED', 'Sai thông tin đăng nhập')))
      const s = await open({ canManage: true })
      await fill(s, '0109876543')
      await userEvent.click(s.getByRole('button', { name: 'Kiểm tra đăng nhập' }))
      await expect.element(s.getByText('Sai thông tin đăng nhập')).toBeInTheDocument()
    })

    it('nhập lần đầu: lưu gọi API với tên đăng nhập + mật khẩu', async () => {
      const s = await open({ canManage: true })
      await fill(s, '0109876543')
      await userEvent.click(s.getByRole('button', { name: 'Lưu' }))
      expect(h.saveMutate).toHaveBeenCalledWith({ username: '0109876543', password: 'Mk@12345' }, expect.anything())
    })

    it('chỉ đổi mật khẩu: tên khác mẫu che bị chặn Lưu', async () => {
      const s = await open({ chainAccount: account, canManage: true })
      await fill(s, '0299999999')
      await expect.element(s.getByText(/Tên đăng nhập khác tài khoản hiện tại/)).toBeInTheDocument()
      await expect.element(s.getByRole('button', { name: 'Lưu' })).toBeDisabled()
    })

    it('chỉ đổi mật khẩu: tên khớp mẫu che thì Lưu được', async () => {
      const s = await open({ chainAccount: account, canManage: true })
      await fill(s, '0112345643')
      await expect.element(s.getByRole('button', { name: 'Lưu' })).toBeEnabled()
    })

    it('đổi sang tài khoản khác: cảnh báo + phải tick xác nhận mới Lưu được', async () => {
      const s = await open({ chainAccount: account, canManage: true })
      await userEvent.click(s.getByLabelText('Đổi sang tài khoản khác'))
      await fill(s, '0299999999')
      await expect.element(s.getByText(/sẽ không có trên tài khoản mới/)).toBeInTheDocument()
      await expect.element(s.getByRole('button', { name: 'Lưu' })).toBeDisabled()
      await userEvent.click(s.getByLabelText(/Tôi hiểu và muốn đổi/))
      await expect.element(s.getByRole('button', { name: 'Lưu' })).toBeEnabled()
    })

    it('lỗi 1627 hiện thông báo kèm link Nhật ký liên thông', async () => {
      h.saveMutate.mockImplementation((_v, o) =>
        o.onError(apiErr('DQG_CHAIN_ACCOUNT_IN_FLIGHT', 'Còn phiếu đang gửi')))
      const s = await open({ chainAccount: account, canManage: true })
      await fill(s, '0112345643')
      await userEvent.click(s.getByRole('button', { name: 'Lưu' }))
      await expect.element(s.getByText(/Còn phiếu đang gửi/)).toBeInTheDocument()
      await expect.element(s.getByRole('link', { name: 'Mở Nhật ký liên thông' })).toBeInTheDocument()
    })
  })
})
