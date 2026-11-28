import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import type { GoodsReceiptWithLines } from '@/api/contract'
import { GoodsReceiptBeInfoRows } from './goods-receipt-be-info-rows'

const base = { status: 'confirmed', paymentStatus: 'PARTIAL', totalAmount: 1_000_000, paidAmount: 700_000, returnedAmount: 300_000 }
const view = (over: Partial<typeof base>) => ({ ...base, ...over }) as unknown as GoodsReceiptWithLines

describe('GoodsReceiptBeInfoRows — Thanh toán', () => {
  it('paid >= total − returns: derived "đã trừ trả hàng" label', async () => {
    const { getByText } = await render(<GoodsReceiptBeInfoRows d={view({})} />)
    await expect.element(getByText('Đã thanh toán (đã trừ trả hàng)')).toBeVisible()
  })

  it('still short of the net debt, or no returns: keeps the stored status label', async () => {
    const short = await render(<GoodsReceiptBeInfoRows d={view({ paidAmount: 600_000 })} />)
    await expect.element(short.getByText(/đã trừ trả hàng/)).not.toBeInTheDocument()
    const none = await render(<GoodsReceiptBeInfoRows d={view({ returnedAmount: 0, paidAmount: 1_000_000 })} />)
    await expect.element(none.getByText(/đã trừ trả hàng/)).not.toBeInTheDocument()
  })
})
