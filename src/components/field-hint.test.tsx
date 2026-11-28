import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'
import { FieldHint } from './field-hint'

describe('FieldHint', () => {
  it('hiện đủ nội dung khi rê vào ô chỉ đọc có giá trị', async () => {
    const { getByPlaceholder } = await render(
      <FieldHint label='Hoạt chất' value='Paracetamol 500mg + Cafein' onlyWithValue>
        <input readOnly placeholder='hc' />
      </FieldHint>,
    )
    await userEvent.hover(getByPlaceholder('hc'))
    await expect.element(page.getByRole('tooltip')).toHaveTextContent('Hoạt chất')
    await expect.element(page.getByRole('tooltip')).toHaveTextContent('Paracetamol 500mg + Cafein')
  })

  it('ô trống + onlyWithValue thì không hiện tooltip', async () => {
    const { getByPlaceholder } = await render(
      <FieldHint label='Hoạt chất' value='' onlyWithValue>
        <input placeholder='hc' />
      </FieldHint>,
    )
    await userEvent.hover(getByPlaceholder('hc'))
    await new Promise((r) => setTimeout(r, 500))
    expect(page.getByRole('tooltip').elements().length).toBe(0)
  })

  it('gõ vào ô: giữ focus và tooltip không hiện (kể cả khi đang rê chuột)', async () => {
    function Box() {
      const [v, setV] = useState('')
      return (
        <FieldHint label='Hoạt chất' value={v} onlyWithValue>
          <input placeholder='hc' value={v} onChange={(e) => setV(e.target.value)} />
        </FieldHint>
      )
    }
    const { getByPlaceholder } = await render(<Box />)
    const input = getByPlaceholder('hc')
    await userEvent.click(input)
    await userEvent.type(input, 'abc')
    await new Promise((r) => setTimeout(r, 500))
    expect(document.activeElement).toBe(input.element())
    expect(page.getByRole('tooltip').elements().length).toBe(0)
  })
})
