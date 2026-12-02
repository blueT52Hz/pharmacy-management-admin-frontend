import { AxiosError, type AxiosResponse } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { DrugSyncStartForm } from './drug-sync-start-dialog'

const h = vi.hoisted(() => ({
  mutate: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
  pending: false,
}))

vi.mock('sonner', () => ({ toast: h.toast }))
vi.mock('@/api/hooks/use-drug-sync', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useStartDrugSync: () => ({ mutate: h.mutate, isPending: h.pending }),
}))

const apiErr = (code: string, message: string) =>
  new AxiosError(message, undefined, undefined, undefined, {
    status: 400,
    data: { code, message },
  } as AxiosResponse)

const renderForm = () => {
  const onStarted = vi.fn()
  const onAlreadyRunning = vi.fn()
  return {
    onStarted,
    onAlreadyRunning,
    ui: render(
      <Dialog open>
        <DialogContent>
          <DrugSyncStartForm
            target='UNITS'
            onStarted={onStarted}
            onAlreadyRunning={onAlreadyRunning}
            onCancel={() => {}}
          />
        </DialogContent>
      </Dialog>
    ),
  }
}

describe('Bắt đầu đồng bộ: kiểm tra kết nối ngay lúc bấm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    h.pending = false
  })

  it('mất kết nối (1607): báo ngay là chưa bắt đầu, không mở tiến trình', async () => {
    h.mutate.mockImplementation((_v, o) =>
      o.onError(
        apiErr('DRUG_SOURCE_UNAVAILABLE', 'Không gọi được CSDL Dược (x)')
      )
    )
    const { ui, onStarted } = renderForm()
    await userEvent.click((await ui).getByRole('button', { name: 'Bắt đầu' }))
    expect(h.toast.error).toHaveBeenCalledWith(
      expect.stringContaining('chưa bắt đầu đồng bộ')
    )
    expect(onStarted).not.toHaveBeenCalled()
  })

  it('tài khoản bị từ chối đăng nhập (1620) / chưa có tài khoản (1640): hiện đúng lời BE', async () => {
    for (const [code, message] of [
      [
        'DQG_LOGIN_FAILED',
        'CSDL Dược từ chối đăng nhập bằng tài khoản đã lưu. Cập nhật tài khoản ở Cài đặt',
      ],
      ['DQG_ACCOUNT_NOT_CONFIGURED', 'Chưa có tài khoản chuỗi CSDL Dược'],
    ] as const) {
      h.toast.error.mockClear()
      h.mutate.mockImplementation((_v, o) => o.onError(apiErr(code, message)))
      const { ui } = renderForm()
      await userEvent.click((await ui).getByRole('button', { name: 'Bắt đầu' }))
      expect(h.toast.error).toHaveBeenCalledWith(message)
    }
  })

  it('đang kiểm tra: nút ghi "Đang kiểm tra kết nối..." và bị khoá', async () => {
    h.pending = true
    const { ui } = renderForm()
    await expect
      .element(
        (await ui).getByRole('button', { name: 'Đang kiểm tra kết nối...' })
      )
      .toBeDisabled()
  })

  it('đang có đợt khác chạy (1608): chuyển sang màn đang chạy, không báo lỗi kết nối', async () => {
    h.mutate.mockImplementation((_v, o) =>
      o.onError(apiErr('DRUG_SYNC_IN_PROGRESS', 'Đang có đợt'))
    )
    const { ui, onAlreadyRunning } = renderForm()
    await userEvent.click((await ui).getByRole('button', { name: 'Bắt đầu' }))
    expect(onAlreadyRunning).toHaveBeenCalled()
    expect(h.toast.error).not.toHaveBeenCalled()
  })
})
