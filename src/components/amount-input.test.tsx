import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { MoneyInput } from './amount-input'

function Controlled({ initial }: { initial?: number }) {
  const [v, setV] = useState<number | undefined>(initial)
  return <MoneyInput aria-label='Đơn giá' value={v || undefined} onChange={(n) => setV(n ?? 0)} />
}

describe('MoneyInput', () => {
  it('typing 11111 into an empty controlled input shows 11.111', async () => {
    const { getByLabelText } = await render(<Controlled />)
    const input = getByLabelText('Đơn giá')
    await userEvent.click(input)
    await userEvent.keyboard('11111')
    await expect.element(input).toHaveValue('11.111')
  })

  it('typing 111111 shows 111.111', async () => {
    const { getByLabelText } = await render(<Controlled />)
    const input = getByLabelText('Đơn giá')
    await userEvent.click(input)
    await userEvent.keyboard('111111')
    await expect.element(input).toHaveValue('111.111')
  })
})
