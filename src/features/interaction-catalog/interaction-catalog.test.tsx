import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { renderEditorPage } from '@/test-utils/render-editor-page'

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('sonner', () => ({ toast }))

import { CatalogTable } from './components/catalog-table'

// Mock MSW (`interaction-catalog`): Warfarin–Aspirin Major, Abacavir–Warfarin Unknown; 3 hoạt chất.
describe('Danh mục tương tác thuốc', () => {
  it('liệt kê hoạt chất và tìm theo tên', async () => {
    const s = await renderEditorPage(<CatalogTable tab='drugs' canEdit={false} />)
    await expect.element(s.getByText('Abacavir')).toBeInTheDocument()
    await expect.element(s.getByText('Aspirin')).toBeInTheDocument()
    await userEvent.fill(s.getByLabelText('Tìm kiếm'), 'warf')
    await expect.element(s.getByText('Warfarin')).toBeInTheDocument()
    await vi.waitFor(() => expect(s.getByText('Abacavir').query()).toBeNull())
  })

  it('cặp hoạt chất lọc theo mức độ; người chỉ xem không thấy nút sửa ghi chú', async () => {
    const s = await renderEditorPage(<CatalogTable tab='pairs' canEdit={false} />)
    await expect.element(s.getByText('Tăng nguy cơ chảy máu.')).toBeInTheDocument()
    expect(s.getByRole('button', { name: /ghi chú/i }).query()).toBeNull()
    expect(s.getByText('Tương tác').query()).not.toBeNull()
  })

  it('thêm rồi sửa ghi chú; lưu sai phiên bản thì báo xung đột', async () => {
    const s = await renderEditorPage(<CatalogTable tab='drugs' canEdit />)
    await expect.element(s.getByText('Abacavir')).toBeInTheDocument()
    await userEvent.click(s.getByRole('button', { name: 'Thêm ghi chú' }).first())
    await userEvent.fill(s.getByLabelText('Nội dung ghi chú'), 'Kiểm tra HLA-B*5701')
    await userEvent.click(s.getByRole('button', { name: 'Lưu' }))
    await expect.element(s.getByText('Kiểm tra HLA-B*5701')).toBeInTheDocument()
    await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith('Đã lưu ghi chú'))

    // Mở hộp thoại sửa rồi để người khác sửa trước bằng một lần lưu khác → phiên bản đã đổi.
    await userEvent.click(s.getByRole('button', { name: 'Sửa ghi chú' }).first())
    await userEvent.fill(s.getByLabelText('Nội dung ghi chú'), 'Bản của tôi')
    const { api } = await import('@/api/client')
    await api.put('/interaction-catalog/notes', { kind: 'DRUG', refKey: 'DDInter1', content: 'Người khác sửa', expectedVersion: 1 })
    await userEvent.click(s.getByRole('button', { name: 'Lưu' }))
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(String(toast.error.mock.calls[0][0])).toMatch(/vừa được .* sửa/)
    await expect.element(s.getByText('Người khác sửa')).toBeInTheDocument()
  })

  it('ánh xạ thuốc → hoạt chất: mỗi thuốc một dòng gộp các hoạt chất, tìm và lọc trạng thái', async () => {
    const s = await renderEditorPage(<CatalogTable tab='mappings' canEdit={false} />)
    // Thuốc có 2 hoạt chất chỉ xuất hiện đúng một lần, cả hai hoạt chất nằm trong dòng đó.
    await expect.element(s.getByText('Warfarin 5mg')).toBeInTheDocument()
    expect(s.getByText('Warfarin 5mg').elements()).toHaveLength(1)
    expect(s.getByText('VD-1-10').elements()).toHaveLength(1)
    await expect.element(s.getByText('Vitamin K')).toBeInTheDocument()
    // Cột trạng thái chỉ có 3 nhãn, không còn gợi ý / cách khớp; ô hoạt chất DDInter không ghi "Chưa khớp".
    expect(s.getByText('Đã khớp', { exact: true }).elements()).toHaveLength(2) // Warfarin, Acid acetylsalicylic
    expect(s.getByText('Cần xem lại', { exact: true }).elements()).toHaveLength(1) // Vitamin K
    expect(s.getByText('Chưa khớp', { exact: true }).elements()).toHaveLength(1) // Cao dược liệu
    expect(s.getByText('Gợi ý', { exact: false }).query()).toBeNull()
    expect(s.getByText('Cách khớp').query()).toBeNull()
    await expect.element(s.getByText('Trạng thái', { exact: true }).first()).toBeInTheDocument()
    // Cột không cần thiết (nhóm thuốc, văn bản thô…) không hiện.
    expect(s.getByText('Nhóm thuốc').query()).toBeNull()
    expect(s.getByRole('button', { name: /ghi chú/i }).query()).toBeNull()

    await userEvent.fill(s.getByLabelText('Tìm kiếm'), 'vitamin')
    await expect.element(s.getByText('Warfarin 5mg')).toBeInTheDocument()
    await vi.waitFor(() => expect(s.getByText('Thuốc lạ').query()).toBeNull())

    await userEvent.fill(s.getByLabelText('Tìm kiếm'), '')
    await userEvent.click(s.getByRole('combobox', { name: 'Trạng thái' }))
    await userEvent.click(s.getByRole('option', { name: 'Khớp đủ hoạt chất' }))
    await expect.element(s.getByText('Aspirin 81mg')).toBeInTheDocument()
    await vi.waitFor(() => expect(s.getByText('Warfarin 5mg').query()).toBeNull())
  })

  it('thêm ghi chú cho một thuốc ánh xạ (gắn theo thuốc, không theo từng hoạt chất)', async () => {
    const s = await renderEditorPage(<CatalogTable tab='mappings' canEdit />)
    await expect.element(s.getByText('Warfarin 5mg')).toBeInTheDocument()
    expect(s.getByRole('button', { name: 'Thêm ghi chú' }).elements()).toHaveLength(3) // 3 thuốc → 3 ô ghi chú
    await userEvent.click(s.getByRole('button', { name: 'Thêm ghi chú' }).first())
    await userEvent.fill(s.getByLabelText('Nội dung ghi chú'), 'Cần dược sĩ kiểm tra lại hoạt chất')
    await userEvent.click(s.getByRole('button', { name: 'Lưu' }))
    await expect.element(s.getByText('Cần dược sĩ kiểm tra lại hoạt chất')).toBeInTheDocument()
  })
})
