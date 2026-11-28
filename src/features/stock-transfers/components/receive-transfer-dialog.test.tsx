import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import type { StockTransferDetail } from '@/api/contract'
import { ReceiveTransferDialog } from './receive-transfer-dialog'

const mutateAsync = vi.fn(async (_: unknown) => {})
vi.mock('@/api/hooks/use-stock-transfers', () => ({ useReceiveTransfer: () => ({ mutateAsync, isPending: false }) }))
vi.mock('./use-transfer-line-info', () => ({
  useTransferLineInfo: () => () => ({ drugName: 'Thuốc A', lotNumber: 'L1', expDate: '2030-01-01' }),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const transfer = {
  id: 't1', code: 'CK001',
  lines: [{ id: 'l1', drugId: 'd1', lotId: 'lot1', qtyInBase: 12_000 }],
} as unknown as StockTransferDetail

describe('ReceiveTransferDialog', () => {
  beforeEach(() => mutateAsync.mockClear())

  it('empty received qty = full shipped qty', async () => {
    const { getByRole } = await render(<ReceiveTransferDialog open onOpenChange={() => {}} transfer={transfer} />)
    await userEvent.click(getByRole('button', { name: 'Xác nhận nhận hàng' }))
    expect(mutateAsync).toHaveBeenCalledWith({
      id: 't1', input: { lines: [{ lineId: 'l1', qtyReceived: 12_000, varianceReason: undefined }] },
    })
  })

  it('"12.000" typed = 12000 (no reason needed); a decimal paste is rejected', async () => {
    const { getByRole, getByPlaceholder } = await render(<ReceiveTransferDialog open onOpenChange={() => {}} transfer={transfer} />)
    const input = getByPlaceholder('12.000')
    await userEvent.fill(input, '11.5')
    await expect.element(input).toHaveValue('')
    await userEvent.fill(input, '12.000')
    await userEvent.click(getByRole('button', { name: 'Xác nhận nhận hàng' }))
    expect(mutateAsync.mock.calls[0][0]).toMatchObject({ input: { lines: [{ qtyReceived: 12_000 }] } })
  })
})
