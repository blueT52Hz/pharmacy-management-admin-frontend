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

function WithDefault({ initial = 0 }: { initial?: number }) {
  const [v, setV] = useState<number | undefined>(initial)
  return (
    <>
      <MoneyInput aria-label='VAT' emptyValue={0} value={v} onChange={setV} />
      <span data-testid='value'>{String(v)}</span>
      <button type='button' onClick={() => setV(5000)}>set</button>
      <button type='button' onClick={() => setV(0)}>reset</button>
    </>
  )
}

describe('MoneyInput emptyValue', () => {
  it('value = emptyValue shows empty with the default as placeholder', async () => {
    const { getByLabelText } = await render(<WithDefault />)
    const input = getByLabelText('VAT')
    await expect.element(input).toHaveValue('')
    await expect.element(input).toHaveAttribute('placeholder', '0')
  })

  it('typing goes straight in (no leading 0 to delete); clearing reports emptyValue', async () => {
    const { getByLabelText, getByTestId } = await render(<WithDefault />)
    const input = getByLabelText('VAT')
    await userEvent.click(input)
    await userEvent.keyboard('25000')
    await expect.element(input).toHaveValue('25.000')
    await userEvent.clear(input)
    await expect.element(input).toHaveValue('')
    await expect.element(getByTestId('value')).toHaveTextContent('0')
  })

  it('a 0 the user types stays visible', async () => {
    const { getByLabelText } = await render(<WithDefault />)
    const input = getByLabelText('VAT')
    await userEvent.click(input)
    await userEvent.keyboard('0')
    await expect.element(input).toHaveValue('0')
  })

  it('external reset to emptyValue empties the field', async () => {
    const { getByLabelText, getByRole } = await render(<WithDefault />)
    const input = getByLabelText('VAT')
    await getByRole('button', { name: 'set', exact: true }).click()
    await expect.element(input).toHaveValue('5.000')
    await getByRole('button', { name: 'reset' }).click()
    await expect.element(input).toHaveValue('')
  })
})
