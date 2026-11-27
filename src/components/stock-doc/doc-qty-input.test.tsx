import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { DocQtyInput } from './doc-qty-input'

function Harness() {
  const [v, setV] = useState('0')
  return <DocQtyInput inputKey='l1' ariaLabel='SL' placeholder='0' zeroAsEmpty emptyHint={false} value={v} onChange={(n) => setV(n || '0')} />
}

describe('DocQtyInput zeroAsEmpty', () => {
  it('default 0 shows empty; typed digits go straight in; a typed 0 stays visible', async () => {
    const { getByLabelText } = await render(<Harness />)
    const input = getByLabelText('SL')
    await expect.element(input).toHaveValue('')
    await userEvent.click(input)
    await userEvent.keyboard('3')
    await expect.element(input).toHaveValue('3')
    await userEvent.clear(input)
    await expect.element(input).toHaveValue('')
    await userEvent.keyboard('0')
    await expect.element(input).toHaveValue('0')
  })
})
