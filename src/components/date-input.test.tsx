import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { DateInput, displayToIso, isoToDisplay } from './date-input'

function Controlled({ initial = '', max, ignoreEmpty = false }: { initial?: string; max?: string; ignoreEmpty?: boolean }) {
  const [v, setV] = useState(initial)
  return (
    <>
      <DateInput aria-label='Ngày' value={v} max={max} onChange={(x) => (ignoreEmpty ? x && setV(x) : setV(x))} />
      <output data-testid='iso'>{v}</output>
      <button type='button'>khác</button>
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

  it('restores the held value on blur when the caller ignores empty', async () => {
    const { getByLabelText, getByRole, getByTestId } = await render(<Controlled initial='2026-03-15' ignoreEmpty />)
    const input = getByLabelText('Ngày')
    await userEvent.clear(input)
    await userEvent.keyboard('121')
    await userEvent.click(getByRole('button', { name: 'khác' }))
    await expect.element(input).toHaveValue('15/03/2026')
    await expect.element(getByTestId('iso')).toHaveTextContent('2026-03-15')
  })

  it('clears half-typed text on blur when the caller accepts empty', async () => {
    const { getByLabelText, getByRole } = await render(<Controlled />)
    const input = getByLabelText('Ngày')
    await userEvent.click(input)
    await userEvent.keyboard('121')
    await userEvent.click(getByRole('button', { name: 'khác' }))
    await expect.element(input).toHaveValue('')
  })

  it('applies size to the input and className only to the wrapper', async () => {
    const { getByLabelText } = await render(
      <DateInput aria-label='Ngày' value='' onChange={() => {}} size='sm' className='w-36' inputClassName='text-end' />
    )
    const input = getByLabelText('Ngày')
    await expect.element(input).toHaveClass('h-8', 'text-end')
    await expect.element(input).not.toHaveClass('w-36')
  })
})
