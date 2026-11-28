import type { ReactNode } from 'react'
import { render } from 'vitest-browser-react'
import { describe, expect, it, vi } from 'vitest'
import { supplierReceiptsSchema } from '@/api/contract'
import { SupplierReceiptsList } from './supplier-report-receipts'

const state = vi.hoisted(() => ({ result: {} as Record<string, unknown>, calls: [] as unknown[] }))
vi.mock('@/api/hooks/use-reports', () => ({
  useSupplierReceipts: (range: unknown) => {
    state.calls.push(range)
    return state.result
  },
}))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, params }: { children: ReactNode; params: { id: string } }) => <a href={`/goods-receipts/${params.id}`}>{children}</a>,
}))

const item = (id: string, total: number, paid: number | null) => ({
  id, code: 'PN' + id, confirmedAt: '2026-11-05T03:00:00.000Z', supplierId: 's1', supplierName: 'Traphaco',
  branchId: 'b1', branchName: 'Chi nhánh 1', totalAmount: total, paidAmount: paid, returnAmount: 0,
  remaining: paid === null ? null : total - paid,
})
const range = { from: '2026-11-01', to: '2026-11-30' }

describe('danh sách phiếu nhập trong báo cáo NCC', () => {
  it('schema nhận paidAmount/remaining null', () => {
    const parsed = supplierReceiptsSchema.parse({ items: [item('1', 100, null)], total: 1 })
    expect(parsed.items[0].remaining).toBeNull()
  })

  it('hiện link phiếu, cột chi nhánh/NCC theo ngữ cảnh, tổng và ghi chú khi bị cắt', async () => {
    state.result = { isLoading: false, error: null, data: { items: [item('1', 100, 40)], total: 5 } }
    const s = await render(<SupplierReceiptsList range={range} supplierId='s1' showBranch />)
    await expect.element(s.getByRole('link', { name: 'PN1' })).toHaveAttribute('href', '/goods-receipts/1')
    await expect.element(s.getByText('Chi nhánh 1')).toBeVisible()
    await expect.element(s.getByText('Tổng 1 phiếu đang hiển thị / 5')).toBeVisible()
    await expect.element(s.getByText(/Hiển thị 1\/5/)).toBeVisible()
    await expect.element(s.getByText('Đã trả (tới nay)')).toBeVisible()
    await expect.element(s.getByText('Còn nợ phiếu')).toBeVisible()
    await expect.element(s.getByText('Trả hàng gắn phiếu (tới nay)')).toBeVisible()
    expect(state.calls[state.calls.length - 1]).toMatchObject({ from: '2026-11-01', to: '2026-11-30', supplierId: 's1', limit: 200 })
    expect(s.getByText('Nhà cung cấp').query()).toBeNull()
  })

  it('lỗi tải', async () => {
    state.result = { isLoading: false, error: new Error('x'), data: undefined }
    const s = await render(<SupplierReceiptsList range={range} showSupplier />)
    await expect.element(s.getByText('Không tải được danh sách phiếu nhập.')).toBeVisible()
  })

  it('rỗng và đang tải', async () => {
    state.result = { isLoading: false, error: null, data: { items: [], total: 0 } }
    const a = await render(<SupplierReceiptsList range={range} showSupplier />)
    await expect.element(a.getByText('Không có phiếu nhập trong kỳ')).toBeVisible()
    state.result = { isLoading: true, error: null, data: undefined }
    await a.unmount()
    const b = await render(<SupplierReceiptsList range={range} showSupplier />)
    expect(b.getByText('Không có phiếu nhập trong kỳ').query()).toBeNull()
  })
})
