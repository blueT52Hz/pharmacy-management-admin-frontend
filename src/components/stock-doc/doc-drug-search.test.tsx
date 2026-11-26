import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

const drug = (id: string) => ({ id, code: id.toUpperCase(), name: `Thuốc ${id}`, baseUnitId: 'u', imageUrl: null })
vi.mock('@/api/hooks/use-drugs', () => ({
  useDrugs: vi.fn(() => ({ data: { items: ['a', 'b', 'c'].map(drug), total: 3 }, isFetching: false })),
}))
vi.mock('@/api/hooks/use-live-stock', () => ({ useLiveStockByDrug: () => ({ data: undefined }) }))

import { useDrugs } from '@/api/hooks/use-drugs'
import { DocDrugSearch, RESTRICTED_FETCH } from './doc-drug-search'

describe('DocDrugSearch — restrictToIds (Kiểm kho)', () => {
  it('tải rộng rồi chỉ gợi ý hàng trong tập', async () => {
    const s = await render(<DocDrugSearch branchId='b1' onPick={() => {}} restrictToIds={new Set(['b'])} />)
    await userEvent.type(s.getByRole('textbox'), 'thu')
    await expect.element(s.getByText('Thuốc b')).toBeInTheDocument()
    expect(s.getByText('Thuốc a').query()).toBeNull()
    expect(vi.mocked(useDrugs)).toHaveBeenLastCalledWith(expect.objectContaining({ pageSize: RESTRICTED_FETCH }))
  })

  it('không truyền tập → như cũ (20 gợi ý, đủ hàng)', async () => {
    const s = await render(<DocDrugSearch branchId='b1' onPick={() => {}} />)
    await userEvent.type(s.getByRole('textbox'), 'thu')
    await expect.element(s.getByText('Thuốc a')).toBeInTheDocument()
    expect(vi.mocked(useDrugs)).toHaveBeenLastCalledWith(expect.objectContaining({ pageSize: 20 }))
  })
})
