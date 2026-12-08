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

function CommitHarness() {
  const [v, setV] = useState('')
  return (
    <div>
      <DocQtyInput inputKey='l2' ariaLabel='SL commit' value={v} onChange={setV} commitOnBlur emptyHint={false} />
      <output aria-label='committed'>{v || '-'}</output>
    </div>
  )
}

describe('DocQtyInput commitOnBlur', () => {
  it('gõ dở chưa cập nhật giá trị ngoài; rời ô mới chốt cả số đã gõ', async () => {
    const { getByLabelText } = await render(<CommitHarness />)
    const input = getByLabelText('SL commit')
    const committed = getByLabelText('committed')
    await userEvent.click(input)
    await userEvent.keyboard('2')
    await expect.element(input).toHaveValue('2')
    await expect.element(committed).toHaveTextContent('-')
    await userEvent.keyboard('0')
    await expect.element(input).toHaveValue('20')
    await expect.element(committed).toHaveTextContent('-')
    await userEvent.tab()
    await expect.element(committed).toHaveTextContent('20')
  })
})

function EnterHarness() {
  const [v, setV] = useState('')
  const [entered, setEntered] = useState(0)
  return (
    <div>
      <DocQtyInput
        inputKey='l3'
        ariaLabel='SL enter'
        value={v}
        onChange={setV}
        commitOnBlur
        onEnter={() => setEntered((n) => n + 1)}
        emptyHint={false}
      />
      <output aria-label='entered'>{entered}</output>
    </div>
  )
}

describe('DocQtyInput onEnter', () => {
  it('rời ô không gọi onEnter; chỉ Enter mới gọi', async () => {
    const { getByLabelText } = await render(<EnterHarness />)
    const input = getByLabelText('SL enter')
    const entered = getByLabelText('entered')
    await userEvent.click(input)
    await userEvent.keyboard('20')
    await userEvent.tab()
    await expect.element(entered).toHaveTextContent('0')
    await userEvent.click(input)
    await userEvent.keyboard('{Enter}')
    await expect.element(entered).toHaveTextContent('1')
  })
})
