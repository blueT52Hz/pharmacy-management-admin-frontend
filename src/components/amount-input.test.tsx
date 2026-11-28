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

describe('MoneyInput clearable', () => {
  function Clearable() {
    const [v, setV] = useState<number | undefined>(1_969_500)
    return (
      <>
        <MoneyInput aria-label='Tiền' clearable emptyValue={0} value={v} onChange={setV} />
        <span data-testid='value'>{String(v)}</span>
      </>
    )
  }

  it('X appears only with text, clears to emptyValue and refocuses', async () => {
    const { getByLabelText, getByRole, getByTestId } = await render(<Clearable />)
    const input = getByLabelText('Tiền')
    await expect.element(input).toHaveValue('1.969.500')
    await userEvent.click(getByRole('button', { name: 'Xoá' }))
    await expect.element(input).toHaveValue('')
    await expect.element(getByTestId('value')).toHaveTextContent('0')
    await expect.element(input).toHaveFocus()
    expect(getByRole('button', { name: 'Xoá' }).elements()).toHaveLength(0)
  })

  it('no X without the clearable prop', async () => {
    const { getByRole } = await render(<Controlled initial={5} />)
    expect(getByRole('button', { name: 'Xoá' }).elements()).toHaveLength(0)
  })
})

describe('MoneyInput không đổi độ lớn khi dán số lẻ', () => {
  it('rejects decimal-looking paste, accepts "1.969.500" and "1969500"', async () => {
    const { getByLabelText } = await render(<Controlled initial={7} />)
    const input = getByLabelText('Đơn giá')
    await userEvent.fill(input, '12.5')
    await expect.element(input).toHaveValue('7')
    await userEvent.fill(input, '1969500.50')
    await expect.element(input).toHaveValue('7')
    await userEvent.fill(input, '1,5')
    await expect.element(input).toHaveValue('7')
    await userEvent.fill(input, '1.969.500')
    await expect.element(input).toHaveValue('1.969.500')
    await userEvent.fill(input, '1969500')
    await expect.element(input).toHaveValue('1.969.500')
  })

  it('typing digit by digit past 4 digits still works (regrouped text)', async () => {
    const { getByLabelText } = await render(<Controlled />)
    const input = getByLabelText('Đơn giá')
    await userEvent.click(input)
    await userEvent.keyboard('1969500')
    await expect.element(input).toHaveValue('1.969.500')
    await userEvent.keyboard('{Backspace}')
    await expect.element(input).toHaveValue('196.950')
  })
})
