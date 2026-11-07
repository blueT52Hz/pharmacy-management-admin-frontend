import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { DateInput, displayToIso, isoToDisplay } from './date-input'

function Controlled({ initial = '', max }: { initial?: string; max?: string }) {
  const [v, setV] = useState(initial)
  return (
    <>
      <DateInput aria-label='Ngày' value={v} max={max} onChange={setV} />
      <output data-testid='iso'>{v}</output>
    </>
  )
}

describe('date-input helpers', () => {
  it('converts between ISO and dd/mm/yyyy', () => {
    expect(isoToDisplay('2026-11-04')).toBe('04/11/2026')
    expect(isoToDisplay('')).toBe('')
    expect(displayToIso('04/11/2026')).toBe('2026-11-04')
    expect(displayToIso('04/11/20')).toBe('')
    expect(displayToIso('31/02/2026')).toBe('')
  })
})

describe('DateInput', () => {
  it('shows an existing value as dd/mm/yyyy', async () => {
    const { getByLabelText } = await render(<Controlled initial='2026-03-15' />)
    await expect.element(getByLabelText('Ngày')).toHaveValue('15/03/2026')
  })

  it('masks typed digits and emits ISO only once the date is complete', async () => {
    const { getByLabelText, getByTestId } = await render(<Controlled />)
    const input = getByLabelText('Ngày')
    await userEvent.click(input)
    await userEvent.keyboard('0411')
    await expect.element(input).toHaveValue('04/11')
    await expect.element(getByTestId('iso')).toHaveTextContent('')
    await userEvent.keyboard('2026')
    await expect.element(input).toHaveValue('04/11/2026')
    await expect.element(getByTestId('iso')).toHaveTextContent('2026-11-04')
  })

  it('emits empty for a date after max', async () => {
    const { getByLabelText, getByTestId } = await render(<Controlled max='2026-01-01' />)
    await userEvent.click(getByLabelText('Ngày'))
    await userEvent.keyboard('02012026')
    await expect.element(getByTestId('iso')).toHaveTextContent('')
  })
})
