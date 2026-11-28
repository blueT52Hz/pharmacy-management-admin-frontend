import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { posMoney } from '../lib/pos-format'
import { PosMoneyInput } from './pos-money-input'

function Harness({ initial = 0 }: { initial?: number }) {
  const [v, setV] = useState(initial)
  return (
    <>
      <PosMoneyInput aria-label='Giảm giá' value={v} onValueChange={setV} />
      <span data-testid='value'>{String(v)}</span>
    </>
  )
}

describe('PosMoneyInput', () => {
  it('0 shows empty with placeholder 0; typing goes straight in', async () => {
    const { getByLabelText, getByTestId } = await render(<Harness />)
    const input = getByLabelText('Giảm giá')
    await expect.element(input).toHaveValue('')
    await expect.element(input).toHaveAttribute('placeholder', '0')
    await userEvent.click(input)
    await userEvent.keyboard('15000')
    await expect.element(input).toHaveValue('15.000')
    await expect.element(getByTestId('value')).toHaveTextContent('15000')
  })

  it('clearing → 0; a typed 0 stays visible', async () => {
    const { getByLabelText, getByTestId } = await render(<Harness initial={2000} />)
    const input = getByLabelText('Giảm giá')
    await expect.element(input).toHaveValue('2.000')
    await userEvent.clear(input)
    await expect.element(input).toHaveValue('')
    await expect.element(getByTestId('value')).toHaveTextContent('0')
    await userEvent.keyboard('0')
    await expect.element(input).toHaveValue('0')
  })
})

/** Mô phỏng ô "Khách thanh toán": trống = trả đủ (paid = customerPaid ?? total). */
function CustomerPaid({ total }: { total: number }) {
  const [customerPaid, setCustomerPaid] = useState<number | undefined>(undefined)
  const paid = customerPaid ?? total
  return (
    <>
      <PosMoneyInput aria-label='Khách thanh toán' allowEmpty placeholder={posMoney(total)} value={customerPaid} onValueChange={setCustomerPaid} />
      <span data-testid='change'>{Math.max(0, paid - total)}</span>
      <span data-testid='debt'>{Math.max(0, total - paid)}</span>
    </>
  )
}

describe('PosMoneyInput allowEmpty (Khách thanh toán)', () => {
  it('empty = pays in full (total as placeholder); typed 0 shows "0" = full debt; clearing returns to pays in full', async () => {
    const { getByLabelText, getByTestId } = await render(<CustomerPaid total={50000} />)
    const input = getByLabelText('Khách thanh toán')
    await expect.element(input).toHaveValue('')
    await expect.element(input).toHaveAttribute('placeholder', '50.000')
    await expect.element(getByTestId('debt')).toHaveTextContent('0')
    await userEvent.click(input)
    await userEvent.keyboard('0')
    await expect.element(input).toHaveValue('0')
    await expect.element(getByTestId('debt')).toHaveTextContent('50000')
    await userEvent.clear(input)
    await expect.element(input).toHaveValue('')
    await expect.element(getByTestId('debt')).toHaveTextContent('0')
    await userEvent.keyboard('100000')
    await expect.element(input).toHaveValue('100.000')
    await expect.element(getByTestId('change')).toHaveTextContent('50000')
  })
})
