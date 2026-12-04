import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { docDateBounds } from '@/lib/doc-date-window'
import { clampLocal, DateTimeInput, displayToLocal, localToDisplay, maskDateTime } from './date-time-input'

/** ignoreEmpty: như các chỗ gọi `v && onChange(v)` (bỏ qua ''). */
function Controlled({
  initial = '',
  min,
  max,
  ignoreEmpty = false,
}: {
  initial?: string
  min?: string
  max?: string
  ignoreEmpty?: boolean
}) {
  const [v, setV] = useState(initial)
  return (
    <>
      <DateTimeInput
        aria-label='Thời gian'
        value={v}
        min={min}
        max={max}
        onChange={(x) => (ignoreEmpty ? x && setV(x) : setV(x))}
      />
      <output data-testid='local'>{v}</output>
      <button type='button'>khác</button>
    </>
  )
}

describe('date-time-input helpers', () => {
  it('converts between local value and dd/mm/yyyy HH:mm', () => {
    expect(localToDisplay('2026-11-04T08:05')).toBe('04/11/2026 08:05')
    expect(localToDisplay('')).toBe('')
    expect(displayToLocal('04/11/2026 08:05')).toBe('2026-11-04T08:05')
    expect(displayToLocal('04/11/2026')).toBe('')
    expect(displayToLocal('31/02/2026 10:00')).toBe('')
    expect(displayToLocal('01/12/2026 24:00')).toBe('')
    expect(displayToLocal('01/12/2026 10:60')).toBe('')
  })

  it('masks digits', () => {
    expect(maskDateTime('011220261030')).toBe('01/12/2026 10:30')
    expect(maskDateTime('0112202610')).toBe('01/12/2026 10')
    expect(maskDateTime('0112')).toBe('01/12')
    expect(maskDateTime('01/12/2026 10:30:59')).toBe('01/12/2026 10:30')
  })

  it('clamps into docDateBounds()', () => {
    const now = new Date('2026-11-26T08:30:00Z') // 15:30 giờ VN
    const { min, max } = docDateBounds(now)
    expect(min).toBe('2026-11-19T00:00')
    expect(clampLocal('2026-11-01T10:00', min, max)).toBe(min)
    expect(clampLocal('2026-12-01T10:00', min, max)).toBe(max)
    expect(clampLocal('2026-11-20T10:00', min, max)).toBe('2026-11-20T10:00')
    expect(clampLocal('2026-11-20T10:00')).toBe('2026-11-20T10:00')
  })
})

describe('DateTimeInput', () => {
  it('shows an existing value and emits only once complete', async () => {
    const { getByLabelText, getByTestId } = await render(<Controlled initial='2026-03-15T09:00' />)
    const input = getByLabelText('Thời gian')
    await expect.element(input).toHaveValue('15/03/2026 09:00')
    await userEvent.clear(input)
    await userEvent.keyboard('0411202608')
    await expect.element(input).toHaveValue('04/11/2026 08')
    await expect.element(getByTestId('local')).toHaveTextContent(/^$/)
    await userEvent.keyboard('05')
    await expect.element(getByTestId('local')).toHaveTextContent('2026-11-04T08:05')
  })

  it('still emits a typed value out of range and marks it invalid', async () => {
    const { getByLabelText, getByTestId } = await render(<Controlled max='2026-01-01T00:00' />)
    const input = getByLabelText('Thời gian')
    await userEvent.click(input)
    await userEvent.keyboard('020120261000')
    await expect.element(getByTestId('local')).toHaveTextContent('2026-01-02T10:00')
    await expect.element(input).toHaveAttribute('aria-invalid', 'true')
  })

  it('restores the last valid value on blur when text is partial or cleared', async () => {
    const { getByLabelText, getByRole, getByTestId } = await render(
      <Controlled initial='2026-03-15T09:00' ignoreEmpty />
    )
    const input = getByLabelText('Thời gian')
    await userEvent.clear(input)
    await userEvent.keyboard('1203')
    await userEvent.click(getByRole('button', { name: 'khác' }))
    await expect.element(input).toHaveValue('15/03/2026 09:00')
    await userEvent.clear(input)
    await userEvent.click(getByRole('button', { name: 'khác' }))
    await expect.element(input).toHaveValue('15/03/2026 09:00')
    await expect.element(getByTestId('local')).toHaveTextContent('2026-03-15T09:00')
  })

  it('auto-fills the time on blur when only the date was typed', async () => {
    const { getByLabelText, getByRole, getByTestId } = await render(
      <Controlled initial='2026-03-15T09:00' ignoreEmpty />
    )
    const input = getByLabelText('Thời gian')
    await userEvent.clear(input)
    await userEvent.keyboard('20032026')
    await userEvent.click(getByRole('button', { name: 'khác' }))
    await expect.element(input).toHaveValue('20/03/2026 09:00')
    await expect.element(getByTestId('local')).toHaveTextContent('2026-03-20T09:00')
  })

  it('uses the current time when only the date was typed and there is no value', async () => {
    const { getByLabelText, getByRole, getByTestId } = await render(<Controlled />)
    const input = getByLabelText('Thời gian')
    await userEvent.click(input)
    await userEvent.keyboard('20032026')
    await userEvent.click(getByRole('button', { name: 'khác' }))
    await expect.element(getByTestId('local')).toHaveTextContent(/^2026-03-20T\d{2}:\d{2}$/)
  })
})
