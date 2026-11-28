import { createRef, useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { NumberInput } from './number-input'

function Harness({ initial, emptyValue, decimal }: { initial: number; emptyValue?: number; decimal?: boolean }) {
  const [v, setV] = useState(initial)
  return (
    <>
      <NumberInput aria-label='Định mức' emptyValue={emptyValue} decimal={decimal} value={v} onValueChange={setV} />
      <span data-testid='value'>{String(v)}</span>
      <button type='button' onClick={() => setV(7000)}>set</button>
    </>
  )
}

describe('NumberInput (số nguyên, tách nghìn)', () => {
  it('value equal to the default shows empty + formatted default as placeholder', async () => {
    const { getByLabelText } = await render(<Harness initial={999_999_999} emptyValue={999_999_999} />)
    const input = getByLabelText('Định mức')
    await expect.element(input).toHaveValue('')
    await expect.element(input).toHaveAttribute('placeholder', '999.999.999')
  })

  it('placeholder defaults to 0 and typing does not need deleting a 0 first', async () => {
    const { getByLabelText, getByTestId } = await render(<Harness initial={0} />)
    const input = getByLabelText('Định mức')
    await expect.element(input).toHaveAttribute('placeholder', '0')
    await userEvent.click(input)
    await userEvent.keyboard('12')
    await expect.element(input).toHaveValue('12')
    await expect.element(getByTestId('value')).toHaveTextContent('12')
  })

  it('typing "1.000.000" (theo mẫu placeholder) → 1000000', async () => {
    const { getByLabelText, getByTestId } = await render(<Harness initial={999_999_999} emptyValue={999_999_999} />)
    const input = getByLabelText('Định mức')
    await userEvent.click(input)
    await userEvent.keyboard('1.000.000')
    await expect.element(input).toHaveValue('1.000.000')
    await expect.element(getByTestId('value')).toHaveTextContent('1000000')
  })

  it('clearing reports the default value; typed 0 stays visible', async () => {
    const { getByLabelText, getByTestId } = await render(<Harness initial={5} emptyValue={1} />)
    const input = getByLabelText('Định mức')
    await expect.element(input).toHaveValue('5')
    await userEvent.clear(input)
    await expect.element(input).toHaveValue('')
    await expect.element(getByTestId('value')).toHaveTextContent('1')
    await userEvent.keyboard('0')
    await expect.element(input).toHaveValue('0')
    await expect.element(getByTestId('value')).toHaveTextContent('0')
  })

  it('follows external value changes', async () => {
    const { getByLabelText, getByRole } = await render(<Harness initial={0} />)
    await getByRole('button', { name: 'set' }).click()
    await expect.element(getByLabelText('Định mức')).toHaveValue('7.000')
  })
})

describe('NumberInput decimal', () => {
  it('keeps type=number, placeholder String(emptyValue), accepts decimals', async () => {
    const { getByLabelText, getByTestId } = await render(<Harness initial={0} decimal />)
    const input = getByLabelText('Định mức')
    await expect.element(input).toHaveAttribute('type', 'number')
    await expect.element(input).toHaveAttribute('placeholder', '0')
    await userEvent.click(input)
    await userEvent.keyboard('2.5')
    await expect.element(getByTestId('value')).toHaveTextContent('2.5')
  })
})

describe('NumberInput clearable', () => {
  function C({ decimal }: { decimal?: boolean }) {
    const [v, setV] = useState(1500)
    return (
      <>
        <NumberInput aria-label='SL' clearable decimal={decimal} value={v} onValueChange={setV} />
        <span data-testid='value'>{String(v)}</span>
      </>
    )
  }

  it.each([false, true])('X clears to emptyValue and refocuses (decimal=%s)', async (decimal) => {
    const { getByLabelText, getByRole, getByTestId } = await render(<C decimal={decimal} />)
    const input = getByLabelText('SL')
    await userEvent.click(getByRole('button', { name: 'Xoá' }))
    await expect.element(input).toHaveValue(decimal ? null : '')
    await expect.element(getByTestId('value')).toHaveTextContent('0')
    await expect.element(input).toHaveFocus()
    expect(getByRole('button', { name: 'Xoá' }).elements()).toHaveLength(0)
  })
})

describe('NumberInput không đổi độ lớn khi dán số lẻ', () => {
  it('rejects "12.5", accepts "1.969.500"', async () => {
    const { getByLabelText, getByTestId } = await render(<Harness initial={7} />)
    const input = getByLabelText('Định mức')
    await userEvent.fill(input, '12.5')
    await expect.element(input).toHaveValue('7')
    await expect.element(getByTestId('value')).toHaveTextContent('7')
    await userEvent.fill(input, '1.969.500')
    await expect.element(input).toHaveValue('1.969.500')
    await expect.element(getByTestId('value')).toHaveTextContent('1969500')
  })

  it.each([false, true])('passes the caller ref to the input element (clearable=%s)', async (clearable) => {
    const ref = createRef<HTMLInputElement>()
    const { getByLabelText } = await render(
      <NumberInput aria-label='Định mức' ref={ref} clearable={clearable} value={5} onValueChange={() => {}} />)
    await expect.element(getByLabelText('Định mức')).toBeVisible()
    expect(ref.current).toBe(getByLabelText('Định mức').element())
  })

  it('selecting part of a formatted number and typing a digit edits it', async () => {
    const { getByLabelText, getByTestId } = await render(<Harness initial={1_969_500} />)
    const input = getByLabelText('Định mức')
    const el = input.element() as HTMLInputElement
    await userEvent.click(input)
    el.setSelectionRange(2, 5) // "969"
    await userEvent.keyboard('1')
    await expect.element(getByTestId('value')).toHaveTextContent('11500')
  })
})
