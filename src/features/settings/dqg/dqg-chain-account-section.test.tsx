import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError, type AxiosResponse } from 'axios'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import type { DqgConnectionList } from '@/api/contract'

const h = vi.hoisted(() => ({
  list: undefined as unknown,
  testMutate: vi.fn(),
  saveMutate: vi.fn(),
  deleteAsync: vi.fn(),
  allBranches: true,
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

vi.mock('@/hooks/use-can', () => ({ useCan: () => true, useCanAccessAllBranches: () => h.allBranches }))

vi.mock('@/api/hooks/use-dqg-connections', () => ({
  useDqgConnections: () => ({ data: h.list, error: null }),
  useTestDqgChainLogin: () => ({ mutate: h.testMutate, isPending: false }),
  useUpdateDqgChainAccount: () => ({ mutate: h.saveMutate, isPending: false }),
  useDeleteDqgChainAccount: () => ({ mutateAsync: h.deleteAsync, isPending: false }),
}))
vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<object>()),
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}))

import { DqgChainAccountSection } from './dqg-chain-account-section'

const apiErr = (code: string, message: string) =>
  new AxiosError(message, undefined, undefined, undefined, { status: 422, data: { code, message } } as AxiosResponse)

const account = {
  username: '0112345643',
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

  it('có tài khoản + canManage: hiện tên đầy đủ, số chi nhánh, nút Thay đổi', async () => {
    h.list = list({ chainAccount: account, canManage: true })
    const s = await render(<DqgChainAccountSection />)
    await expect.element(s.getByText('0112345643')).toBeInTheDocument()
    await expect.element(s.getByText('3 chi nhánh đang dùng')).toBeInTheDocument()
    await expect.element(s.getByRole('button', { name: 'Thay đổi' })).toBeInTheDocument()
  })

  it('có tài khoản, không canManage (không có username): hiện tên che, không có nút Thay đổi', async () => {
    h.list = list({ chainAccount: { ...account, username: undefined } })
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

  it('vai trò chi nhánh: không hiện khối tài khoản chuỗi', async () => {
    h.allBranches = false
    h.list = list({})
    const s = await render(<DqgChainAccountSection />)
    expect(s.getByText('Chưa có tài khoản CSDL Dược').query()).toBeNull()
    expect(s.getByText(/Tài khoản CSDL Dược của chuỗi/).query()).toBeNull()
    h.allBranches = true
  })

  it('chưa có tài khoản, không canManage: dặn liên hệ Quản trị toàn hệ thống', async () => {
    h.list = list({})
    const s = await render(<DqgChainAccountSection />)
    await expect.element(s.getByText(/Liên hệ Quản trị toàn hệ thống/)).toBeInTheDocument()
    expect(s.getByRole('button', { name: 'Nhập tài khoản' }).query()).toBeNull()
  })

  describe('xoá tài khoản', () => {
    const openDelete = async (over: Partial<DqgConnectionList>) => {
      h.list = list(over)
      const s = await render(<DqgChainAccountSection />)
      await userEvent.click(s.getByRole('button', { name: 'Xoá tài khoản' }))
      return s
    }

    it('không canManage hoặc chưa có tài khoản: không có nút Xoá tài khoản', async () => {
      h.list = list({ chainAccount: account })
      const a = await render(<DqgChainAccountSection />)
      expect(a.getByRole('button', { name: 'Xoá tài khoản' }).query()).toBeNull()
      h.list = list({ canManage: true })
      const b = await render(<DqgChainAccountSection />)
      expect(b.getByRole('button', { name: 'Xoá tài khoản' }).query()).toBeNull()
    })

    it('còn chi nhánh đang dùng: chặn, giải thích và có nút tới màn Kết nối chi nhánh, không gọi xoá', async () => {
      const s = await openDelete({ chainAccount: account, canManage: true }) // branchCount 3
      await expect.element(s.getByText('Chưa xoá được tài khoản')).toBeInTheDocument()
      await expect.element(s.getByText(/Còn 3 chi nhánh đang kết nối/)).toBeInTheDocument()
      await expect.element(s.getByRole('link', { name: 'Đến màn Kết nối chi nhánh' })).toHaveAttribute('href', '/dqg-connections')
      expect(s.getByRole('button', { name: 'Xoá tài khoản' }).query()).toBeNull()
      expect(h.deleteAsync).not.toHaveBeenCalled()
    })

    it('không còn chi nhánh: xác nhận rồi xoá, nói rõ chỉ xoá bản lưu trong hệ thống', async () => {
      h.deleteAsync.mockResolvedValue(undefined)
      const s = await openDelete({ chainAccount: { ...account, branchCount: 0 }, canManage: true })
      await expect.element(s.getByText('Xoá tài khoản CSDL Dược của chuỗi?')).toBeInTheDocument()
      await expect.element(s.getByText(/không bị ảnh hưởng/)).toBeInTheDocument()
      await userEvent.click(s.getByRole('button', { name: 'Xoá tài khoản' }))
      expect(h.deleteAsync).toHaveBeenCalledTimes(1)
      await vi.waitFor(() => expect(s.getByText('Xoá tài khoản CSDL Dược của chuỗi?').query()).toBeNull())
    })

    it('BE chặn lúc bấm xoá (1630): chuyển sang thông báo chặn kèm nút tới màn kết nối', async () => {
      h.deleteAsync.mockRejectedValue(
        apiErr('DQG_CHAIN_ACCOUNT_IN_USE', 'Còn 1 chi nhánh đang kết nối CSDL Dược bằng tài khoản này (Nhà thuốc A).'),
      )
      const s = await openDelete({ chainAccount: { ...account, branchCount: 0 }, canManage: true })
      await userEvent.click(s.getByRole('button', { name: 'Xoá tài khoản' }))
      await expect.element(s.getByText(/Nhà thuốc A/)).toBeInTheDocument()
      await expect.element(s.getByRole('link', { name: 'Đến màn Kết nối chi nhánh' })).toBeInTheDocument()
    })

    it('BE chặn vì còn đợt đồng bộ thuốc dở (1631): thông báo kèm nút tới màn Đồng bộ thuốc', async () => {
      h.deleteAsync.mockRejectedValue(
        apiErr('DQG_CHAIN_ACCOUNT_SYNC_OPEN', 'Đang có đợt đồng bộ thuốc từ CSDL Dược chạy hoặc tạm dừng.'),
      )
      const s = await openDelete({ chainAccount: { ...account, branchCount: 0 }, canManage: true })
      await userEvent.click(s.getByRole('button', { name: 'Xoá tài khoản' }))
      await expect.element(s.getByText('Chưa xoá được tài khoản')).toBeInTheDocument()
      await expect.element(s.getByText(/đồng bộ thuốc từ CSDL Dược/)).toBeInTheDocument()
      await expect.element(s.getByRole('link', { name: 'Đến màn Đồng bộ thuốc' })).toHaveAttribute('href', '/drug-sync')
    })

    it('lỗi khác: hiện lỗi ngay trong hộp thoại, vẫn cho thử lại', async () => {
      h.deleteAsync.mockRejectedValue(apiErr('X', 'Máy chủ bận'))
      const s = await openDelete({ chainAccount: { ...account, branchCount: 0 }, canManage: true })
      await userEvent.click(s.getByRole('button', { name: 'Xoá tài khoản' }))
      await expect.element(s.getByText('Máy chủ bận')).toBeInTheDocument()
      await expect.element(s.getByRole('button', { name: 'Xoá tài khoản' })).toBeInTheDocument()
    })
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

    it('nhập lần đầu: ô tên trống, lưu gửi mode switch', async () => {
      const s = await open({ canManage: true })
      await expect.element(s.getByLabelText('Tên đăng nhập (mã số thuế)')).toHaveValue('')
      await fill(s, '0109876543')
      await userEvent.click(s.getByRole('button', { name: 'Lưu' }))
      expect(h.saveMutate).toHaveBeenCalledWith(
        { username: '0109876543', password: 'Mk@12345', mode: 'switch' }, expect.anything())
    })

    it('đã có tài khoản: ô tên điền sẵn, không còn radio chọn chế độ', async () => {
      const s = await open({ chainAccount: account, canManage: true })
      await expect.element(s.getByLabelText('Tên đăng nhập (mã số thuế)')).toHaveValue('0112345643')
      expect(s.getByRole('radio').query()).toBeNull()
    })

    it('giữ nguyên tên: không cảnh báo, gửi mode password', async () => {
      const s = await open({ chainAccount: account, canManage: true })
      await userEvent.fill(s.getByLabelText('Mật khẩu', { exact: true }), 'Mk@12345')
      expect(s.getByText(/sẽ không có trên tài khoản mới/).query()).toBeNull()
      await userEvent.click(s.getByRole('button', { name: 'Lưu' }))
      expect(h.saveMutate).toHaveBeenCalledWith(
        { username: '0112345643', password: 'Mk@12345', mode: 'password' }, expect.anything())
    })

    it('đổi tên: cảnh báo + phải tick xác nhận, gửi mode switch', async () => {
      const s = await open({ chainAccount: account, canManage: true })
      await fill(s, '0299999999')
      await expect.element(s.getByText(/sẽ không có trên tài khoản mới/)).toBeInTheDocument()
      await expect.element(s.getByRole('button', { name: 'Lưu' })).toBeDisabled()
      await userEvent.click(s.getByLabelText(/Tôi hiểu và muốn đổi/))
      await expect.element(s.getByRole('button', { name: 'Lưu' })).toBeEnabled()
      await userEvent.click(s.getByRole('button', { name: 'Lưu' }))
      expect(h.saveMutate).toHaveBeenCalledWith(
        { username: '0299999999', password: 'Mk@12345', mode: 'switch' }, expect.anything())
    })

    it('kết quả kiểm tra cũ bị bỏ khi đã sửa ô', async () => {
      h.testMutate.mockImplementation((_v, o) => o.onSuccess())
      const s = await open({ canManage: true })
      await fill(s, '0109876543')
      await userEvent.click(s.getByRole('button', { name: 'Kiểm tra đăng nhập' }))
      await expect.element(s.getByText('Đăng nhập thành công')).toBeInTheDocument()
      await userEvent.fill(s.getByLabelText('Mật khẩu', { exact: true }), 'KhacMk@1')
      expect(s.getByText('Đăng nhập thành công').query()).toBeNull()
    })

    it('kết quả kiểm tra về muộn sau khi sửa ô thì không hiện', async () => {
      let done: (() => void) | undefined
      h.testMutate.mockImplementation((_v, o) => { done = o.onSuccess })
      const s = await open({ canManage: true })
      await fill(s, '0109876543')
      await userEvent.click(s.getByRole('button', { name: 'Kiểm tra đăng nhập' }))
      await userEvent.fill(s.getByLabelText('Mật khẩu', { exact: true }), 'KhacMk@1')
      done?.()
      await new Promise((r) => setTimeout(r, 50))
      expect(s.getByText('Đăng nhập thành công').query()).toBeNull()
    })

    it('kiểm tra đăng nhập bị 429 hiện "Thử quá nhiều lần"', async () => {
      h.testMutate.mockImplementation((_v, o) =>
        o.onError(new AxiosError('x', undefined, undefined, undefined, { status: 429, data: { code: 'TOO_MANY_REQUESTS', message: 'Đã vượt quá' } } as AxiosResponse)))
      const s = await open({ canManage: true })
      await fill(s, '0109876543')
      await userEvent.click(s.getByRole('button', { name: 'Kiểm tra đăng nhập' }))
      await expect.element(s.getByText('Thử quá nhiều lần, vui lòng đợi 1 phút')).toBeInTheDocument()
    })

    it('lỗi 1629 khi lưu hiện thông báo rõ', async () => {
      h.saveMutate.mockImplementation((_v, o) =>
        o.onError(apiErr('DQG_CHAIN_USERNAME_MISMATCH', 'mismatch')))
      const s = await open({ chainAccount: account, canManage: true })
      await userEvent.fill(s.getByLabelText('Mật khẩu', { exact: true }), 'Mk@12345')
      await userEvent.click(s.getByRole('button', { name: 'Lưu' }))
      await expect.element(s.getByText(/Tên đăng nhập khác tài khoản hiện tại/)).toBeInTheDocument()
    })

    it('lỗi 1621 khi lưu hiện đúng câu BE trả về', async () => {
      h.saveMutate.mockImplementation((_v, o) =>
        o.onError(apiErr('DQG_CHAIN_ACCOUNT_EXISTS', 'Đã có tài khoản chuỗi, chỉ đổi được mật khẩu')))
      const s = await open({ canManage: true })
      await fill(s, '0109876543')
      await userEvent.click(s.getByRole('button', { name: 'Lưu' }))
      await expect.element(s.getByText('Đã có tài khoản chuỗi, chỉ đổi được mật khẩu')).toBeInTheDocument()
    })

    it('lỗi 1627 hiện thông báo kèm link Nhật ký liên thông', async () => {
      h.saveMutate.mockImplementation((_v, o) =>
        o.onError(apiErr('DQG_CHAIN_ACCOUNT_IN_FLIGHT', 'Còn phiếu đang gửi')))
      const s = await open({ chainAccount: account, canManage: true })
      await userEvent.fill(s.getByLabelText('Mật khẩu', { exact: true }), 'Mk@12345')
      await userEvent.click(s.getByRole('button', { name: 'Lưu' }))
      await expect.element(s.getByText(/Còn phiếu đang gửi/)).toBeInTheDocument()
      await expect.element(s.getByRole('link', { name: 'Mở Nhật ký liên thông' })).toBeInTheDocument()
    })
  })
})
