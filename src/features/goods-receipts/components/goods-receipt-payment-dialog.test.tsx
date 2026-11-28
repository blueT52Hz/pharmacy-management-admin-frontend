import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { GoodsReceiptPaymentDialog } from './goods-receipt-payment-dialog'

const mutateAsync = vi.fn(async (_: { id: string; paidAmount: number }) => {})
vi.mock('@/api/hooks/use-goods-receipts', () => ({
  useUpdateGoodsReceiptPayment: () => ({ mutateAsync, isPending: false }),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const receipt = { id: 'r1', code: 'PN001', totalAmount: 1_969_500, paidAmount: 500_000 }
const renderDialog = () => render(<GoodsReceiptPaymentDialog open onOpenChange={() => {}} receipt={receipt} />)

describe('GoodsReceiptPaymentDialog', () => {
  beforeEach(() => mutateAsync.mockClear())

  it('prefills the full amount with separators, debt 0, and submits the parsed total', async () => {
    const { getByLabelText, getByText, getByRole } = await renderDialog()
    await expect.element(getByLabelText('Tổng đã trả NCC')).toHaveValue('1.969.500')
    await expect.element(getByText('Còn nợ: 0')).toBeVisible()
    await userEvent.click(getByRole('button', { name: 'Lưu' }))
    expect(mutateAsync).toHaveBeenCalledWith({ id: 'r1', paidAmount: 1_969_500 })
  })

  it('X clears to 0 (debt = total) and typing a partial amount submits that number', async () => {
    const { getByLabelText, getByText, getByRole } = await renderDialog()
    await userEvent.click(getByRole('button', { name: 'Xoá' }))
    await expect.element(getByText('Còn nợ: 1.969.500')).toBeVisible()
    await userEvent.type(getByLabelText('Tổng đã trả NCC'), '1000000')
    await expect.element(getByLabelText('Tổng đã trả NCC')).toHaveValue('1.000.000')
    await userEvent.click(getByRole('button', { name: 'Lưu' }))
    expect(mutateAsync).toHaveBeenCalledWith({ id: 'r1', paidAmount: 1_000_000 })
  })

  it('amount above total is invalid and disables Lưu; lowering below paid warns', async () => {
    const { getByLabelText, getByRole, getByText } = await renderDialog()
    await userEvent.fill(getByLabelText('Tổng đã trả NCC'), '99999999')
    await expect.element(getByRole('button', { name: 'Lưu' })).toBeDisabled()
    await userEvent.click(getByRole('button', { name: 'Xoá' }))
    await userEvent.type(getByLabelText('Tổng đã trả NCC'), '100')
    await expect.element(getByText(/Không thể giảm số đã trả/)).toBeVisible()
  })

  it('fractional total is rounded: prefilled and Lưu stays enabled', async () => {
    const { getByLabelText, getByRole } = await render(
      <GoodsReceiptPaymentDialog open onOpenChange={() => {}} receipt={{ ...receipt, totalAmount: 1_969_500.4 }} />)
    await expect.element(getByLabelText('Tổng đã trả NCC')).toHaveValue('1.969.500')
    await expect.element(getByRole('button', { name: 'Lưu' })).toBeEnabled()
  })

  it('warns that linked supplier returns lower the real debt (prefill stays at Cần trả)', async () => {
    const { getByText, getByLabelText } = await renderDialog()
    await expect.element(getByText(/có phiếu trả hàng NCC gắn với nó/)).toBeVisible()
    await expect.element(getByLabelText('Tổng đã trả NCC')).toHaveValue('1.969.500')
  })
})
