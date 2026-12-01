import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { renderEditorPage } from '@/test-utils/render-editor-page'

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('sonner', () => ({ toast }))

import { SettingsSupport } from '@/features/settings/support'
import { supportQrSrc } from '@/api/hooks/use-support-qr'
import { OrphanNotesTable } from './components/orphan-notes-table'

// PNG 1x1 hợp lệ.
const PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

describe('Ghi chú không còn dòng gốc (mock)', () => {
  it('liệt kê ghi chú không còn dòng gốc và xoá được', async () => {
    const s = await renderEditorPage(<OrphanNotesTable />)
    await expect.element(s.getByText('Ghi chú cũ của một cặp không còn trong dữ liệu.')).toBeInTheDocument()
    await userEvent.click(s.getByRole('button', { name: 'Xoá ghi chú' }))
    await expect.element(s.getByText('Mọi ghi chú đều còn dòng gốc.')).toBeInTheDocument()
    expect(toast.success).toHaveBeenCalledWith('Đã xoá ghi chú')
  })
})

describe('Cài đặt → Hỗ trợ (ảnh QR Zalo)', () => {
  it('quản trị toàn hệ thống đổi ảnh rồi quay về ảnh mặc định', async () => {
    const s = await renderEditorPage(<SettingsSupport />, 'u0')
    await expect.element(s.getByText('Đang dùng ảnh mặc định.', { exact: false })).toBeInTheDocument()
    const file = new File([Uint8Array.from(atob(PNG_B64), (c) => c.charCodeAt(0))], 'qr.png', { type: 'image/png' })
    await userEvent.upload(s.getByLabelText('Chọn ảnh QR mới'), file)
    await expect.element(s.getByText('Đang dùng ảnh do quản trị tải lên.', { exact: false })).toBeInTheDocument()
    expect(toast.success).toHaveBeenCalledWith('Đã đổi ảnh QR Zalo')
    expect(supportQrSrc({ hasCustom: true, updatedAt: 'x' })).toContain('/support-qr/image?v=x')

    await userEvent.click(s.getByRole('button', { name: 'Dùng ảnh mặc định' }))
    await expect.element(s.getByText('Đang dùng ảnh mặc định.', { exact: false })).toBeInTheDocument()
  })

  it('từ chối tệp không phải ảnh và không có nút đổi với người thiếu quyền', async () => {
    const s = await renderEditorPage(<SettingsSupport />, 'u0')
    await expect.element(s.getByText('Đang dùng ảnh mặc định.', { exact: false })).toBeInTheDocument()
    await userEvent.upload(s.getByLabelText('Chọn ảnh QR mới'), new File(['x'], 'a.pdf', { type: 'application/pdf' }))
    expect(toast.error).toHaveBeenCalledWith('Chỉ nhận ảnh PNG, JPEG hoặc WEBP')
  })

  it('vai không có system-setting:update chỉ xem, không thấy nút đổi', async () => {
    const s = await renderEditorPage(<SettingsSupport />, 'u3')
    await expect.element(s.getByText('Bạn chỉ xem được thiết lập này.')).toBeInTheDocument()
    expect(s.getByRole('button', { name: 'Đổi ảnh' }).query()).toBeNull()
  })
})
