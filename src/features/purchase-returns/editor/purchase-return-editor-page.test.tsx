import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

// Router + khung layout không thuộc phạm vi test; phiên, store, MSW và các hook dữ liệu là thật.
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  useNavigate: () => () => {},
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}))
vi.mock('@/components/layout/header', () => ({ Header: ({ children }: { children: ReactNode }) => <div>{children}</div> }))
vi.mock('@/components/layout/main', () => ({ Main: ({ children }: { children: ReactNode }) => <main>{children}</main> }))
vi.mock('@/components/stock-doc/use-leave-guard', () => ({ useLeaveGuard: () => ({ allowNextLeave: () => {}, dialog: null }) }))
vi.mock('@/components/profile-dropdown', () => ({ ProfileDropdown: () => null }))
vi.mock('@/components/theme-switch', () => ({ ThemeSwitch: () => null }))

import { renderEditorPage } from '@/test-utils/render-editor-page'
import { PurchaseReturnEditorPage } from './purchase-return-editor-page'

describe('PurchaseReturnEditorPage — nút nhập Excel theo chế độ', () => {
  it('trả nhanh (không có phiếu nhập gốc): có khối + ô tìm F3 + ghi chú trần 200 dòng', async () => {
    const s = await renderEditorPage(<PurchaseReturnEditorPage />)
    await expect.element(s.getByRole('button', { name: 'Chọn file dữ liệu' })).toBeVisible()
    await expect.element(s.getByRole('textbox', { name: /Tìm hàng hóa theo mã, tên, barcode, số đăng ký/ })).toBeVisible()
    await expect.element(s.getByTestId('doc-line-limit-note')).toHaveTextContent('Hiện có 0/200')
  })

  it('trả theo phiếu nhập gốc (?receiptId=): KHÔNG có nút/khối Excel, không ô tìm hàng, không ghi chú trần', async () => {
    const s = await renderEditorPage(<PurchaseReturnEditorPage receiptId='gr-khong-co' />)
    await expect.element(s.getByRole('heading', { name: 'Trả hàng nhập' })).toBeVisible()
    expect(document.body.textContent).not.toContain('Chọn file dữ liệu')
    expect(s.getByRole('button', { name: 'Thêm hàng từ file Excel' }).query()).toBeNull()
    expect(s.getByRole('textbox', { name: /Tìm hàng hóa/ }).query()).toBeNull()
    expect(s.getByTestId('doc-line-limit-note').query()).toBeNull()
  })
})
