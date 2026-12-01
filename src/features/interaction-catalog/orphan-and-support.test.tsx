import { renderEditorPage } from '@/test-utils/render-editor-page'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { SettingsSupport } from '@/features/settings/support'
import { OrphanNotesTable } from './components/orphan-notes-table'
import { SupportLinksPanel } from './feedback'

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('sonner', () => ({ toast }))
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}))

describe('Ghi chú mất liên kết (mock)', () => {
  it('liệt kê ghi chú mất liên kết và xoá được', async () => {
    const s = await renderEditorPage(<OrphanNotesTable />)
    await expect
      .element(s.getByText('Ghi chú cũ của một cặp không còn trong dữ liệu.'))
      .toBeInTheDocument()
    await userEvent.click(s.getByRole('button', { name: 'Xoá ghi chú' }))
    await expect
      .element(s.getByText('Không có ghi chú nào mất liên kết.'))
      .toBeInTheDocument()
    expect(toast.success).toHaveBeenCalledWith('Đã xoá ghi chú')
  })
})

describe('Kênh hỗ trợ: trang Góp ý + Cài đặt → Hỗ trợ (QR tạo từ link)', () => {
  it('chưa có kênh: trang Góp ý báo chưa cấu hình, quản trị có đường dẫn tới Cài đặt', async () => {
    const s = await renderEditorPage(<SupportLinksPanel />, 'u0')
    await expect
      .element(s.getByText('Chưa cấu hình kênh hỗ trợ'))
      .toBeInTheDocument()
    await expect
      .element(s.getByRole('link', { name: 'Mở Cài đặt → Hỗ trợ' }))
      .toBeInTheDocument()
  })

  it('quản trị thêm hai kênh, từ chối link sai/trùng, lưu rồi trang Góp ý hiện QR + nút mở/sao chép', async () => {
    const s = await renderEditorPage(<SettingsSupport />, 'u0')
    await expect.element(s.getByText('Chưa có kênh nào.')).toBeInTheDocument()
    await userEvent.click(s.getByRole('button', { name: 'Thêm kênh' }))
    await userEvent.fill(s.getByLabelText('Nhãn kênh 1'), 'Zalo kỹ thuật viên')
    await userEvent.fill(s.getByLabelText('Link kênh 1'), 'zalo.me/123')
    await expect
      .element(s.getByText('Link không hợp lệ', { exact: false }))
      .toBeInTheDocument()
    await userEvent.fill(
      s.getByLabelText('Link kênh 1'),
      '  https://zalo.me/0123  '
    )
    await expect
      .element(s.getByLabelText('Xem trước QR kênh 1'))
      .toBeInTheDocument()

    await userEvent.click(s.getByRole('button', { name: 'Thêm kênh' }))
    await userEvent.fill(s.getByLabelText('Nhãn kênh 2'), 'Facebook')
    await userEvent.fill(
      s.getByLabelText('Link kênh 2'),
      'https://zalo.me/0123'
    )
    await expect
      .element(s.getByText('Link bị trùng').first())
      .toBeInTheDocument()
    await userEvent.click(s.getByRole('button', { name: 'Lưu thay đổi' }))
    expect(toast.success).not.toHaveBeenCalledWith('Đã lưu kênh hỗ trợ')

    await userEvent.fill(
      s.getByLabelText('Link kênh 2'),
      'https://facebook.com/ktv'
    )
    // Kéo dòng 2 lên đầu bằng bàn phím: Space nhấc, mũi tên lên, Space thả.
    s.getByRole('button', { name: 'Kéo để đổi thứ tự kênh 2' })
      .element()
      .focus()
    await userEvent.keyboard(' ')
    await userEvent.keyboard('{ArrowUp}')
    await userEvent.keyboard(' ')
    await vi.waitFor(() =>
      expect(
        (s.getByLabelText('Nhãn kênh 1').element() as HTMLInputElement).value
      ).toBe('Facebook')
    )
    await userEvent.click(s.getByRole('button', { name: 'Lưu thay đổi' }))
    await vi.waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Đã lưu kênh hỗ trợ')
    )

    const page = await renderEditorPage(<SupportLinksPanel />, 'u3')
    await expect
      .element(page.getByText('Facebook', { exact: true }))
      .toBeInTheDocument()
    await expect
      .element(page.getByText('Zalo kỹ thuật viên', { exact: true }))
      .toBeInTheDocument()
    await expect
      .element(page.getByLabelText('Mã QR Facebook'))
      .toBeInTheDocument()
    await expect
      .element(page.getByRole('link', { name: 'Mở link' }).first())
      .toHaveAttribute('href', 'https://facebook.com/ktv')
    expect(
      page.getByRole('link', { name: 'Mở Cài đặt → Hỗ trợ' }).query()
    ).toBeNull()
  })

  it('tối đa 6 kênh: hết nút thêm', async () => {
    const s = await renderEditorPage(<SettingsSupport />, 'u0')
    await expect.element(s.getByLabelText('Nhãn kênh 2')).toBeInTheDocument()
    for (let n = 3; n <= 6; n++)
      await userEvent.click(s.getByRole('button', { name: 'Thêm kênh' }))
    await expect.element(s.getByLabelText('Nhãn kênh 6')).toBeInTheDocument()
    await expect
      .element(s.getByRole('button', { name: 'Thêm kênh' }))
      .toBeDisabled()
  })

  it('vai không có system-setting:update chỉ xem, không có nút sửa', async () => {
    const s = await renderEditorPage(<SettingsSupport />, 'u3')
    await expect
      .element(s.getByText('Bạn chỉ xem được thiết lập này.'))
      .toBeInTheDocument()
    expect(s.getByRole('button', { name: 'Thêm kênh' }).query()).toBeNull()
    expect(s.getByRole('button', { name: 'Lưu thay đổi' }).query()).toBeNull()
  })
})
