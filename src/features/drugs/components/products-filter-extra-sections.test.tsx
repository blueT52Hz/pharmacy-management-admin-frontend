import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { StockFilterSection } from './products-filter-extra-sections'

const patch = vi.fn()
let search: Record<string, unknown> = {}
vi.mock('./use-products-search', () => ({ useProductsSearch: () => ({ search, patch }) }))

describe('StockFilterSection (tuỳ chỉnh)', () => {
  beforeEach(() => { patch.mockClear(); search = { stock: 'custom', stockOp: 'lt' } })

  it('blank value commits nothing (no filter value)', async () => {
    const { getByLabelText } = await render(<StockFilterSection />)
    const input = getByLabelText('Giá trị tồn')
    await userEvent.click(input)
    await userEvent.keyboard('{Enter}')
    expect(patch).not.toHaveBeenCalled()
  })

  it('typed 1.500 commits 1500; clearing an existing value commits undefined', async () => {
    const { getByLabelText } = await render(<StockFilterSection />)
    const input = getByLabelText('Giá trị tồn')
    await userEvent.fill(input, '1500')
    await expect.element(input).toHaveValue('1.500')
    await userEvent.keyboard('{Enter}')
    expect(patch).toHaveBeenCalledWith({ stockValue: 1500 })
  })

  it('existing value cleared → stockValue undefined', async () => {
    search = { stock: 'custom', stockOp: 'lt', stockValue: 20 }
    const { getByLabelText } = await render(<StockFilterSection />)
    const input = getByLabelText('Giá trị tồn')
    await userEvent.fill(input, '')
    await userEvent.keyboard('{Enter}')
    expect(patch).toHaveBeenCalledWith({ stockValue: undefined })
  })
})
