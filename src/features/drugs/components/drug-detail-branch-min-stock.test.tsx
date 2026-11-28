import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { DrugBranchMinStock } from './drug-detail-branch-min-stock'

const upsert = vi.fn()
vi.mock('@/hooks/use-can', () => ({ useCan: () => true }))
vi.mock('@/api/hooks/use-branches', () => ({
  useBranches: () => ({ isLoading: false, data: [{ id: 'b1', name: 'CN 1', status: 'ACTIVE' }] }),
}))
vi.mock('@/api/hooks/use-branch-products', () => ({
  useBranchProducts: () => ({ isLoading: false, data: [] }),
  useUpsertBranchProduct: () => ({ mutate: upsert, isPending: false }),
  useDeleteBranchProduct: () => ({ mutate: vi.fn(), isPending: false }),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

describe('DrugBranchMinStock: trống khác 0', () => {
  beforeEach(() => { upsert.mockClear() })

  it('empty (no own threshold) → Lưu disabled, nothing saved', async () => {
    const { getByRole, getByPlaceholder } = await render(<DrugBranchMinStock drugId='d1' minStock={5} />)
    const input = getByPlaceholder('Dùng ngưỡng chung')
    await expect.element(input).toHaveValue('')
    await expect.element(getByRole('button', { name: 'Lưu' })).toBeDisabled()
    await userEvent.fill(input, '7')
    await expect.element(getByRole('button', { name: 'Lưu' })).toBeEnabled()
    await userEvent.fill(input, '')
    await expect.element(getByRole('button', { name: 'Lưu' })).toBeDisabled()
    expect(upsert).not.toHaveBeenCalled()
  })

  it('typed 0 is a real value and is saved as 0', async () => {
    const { getByRole, getByPlaceholder } = await render(<DrugBranchMinStock drugId='d1' minStock={5} />)
    await userEvent.fill(getByPlaceholder('Dùng ngưỡng chung'), '0')
    await userEvent.click(getByRole('button', { name: 'Lưu' }))
    expect(upsert.mock.calls[0][0]).toMatchObject({ branchId: 'b1', productId: 'd1', minStockLevel: 0 })
  })
})
