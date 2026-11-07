import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { ExpiryCell } from './expiry-cell'

const isoInDays = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

describe('ExpiryCell (màn Lô hàng)', () => {
  it('hiện số ngày còn lại / quá hạn / hết hạn hôm nay', async () => {
    const future = await render(<ExpiryCell date={isoInDays(10)} />)
    await expect.element(future.getByText('Còn 10 ngày')).toBeInTheDocument()
    const past = await render(<ExpiryCell date={isoInDays(-3)} />)
    await expect.element(past.getByText('Quá hạn 3 ngày')).toBeInTheDocument()
    const today = await render(<ExpiryCell date={isoInDays(0)} />)
    await expect.element(today.getByText('Hết hạn hôm nay')).toBeInTheDocument()
  })
})
