import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const { mutation } = vi.hoisted(() => ({ mutation: () => ({ mutateAsync: vi.fn(), isPending: false }) }))
vi.mock('@tanstack/react-query', async (orig) => ({ ...(await orig<object>()), useQueryClient: () => ({ invalidateQueries: vi.fn() }) }))
vi.mock('@tanstack/react-router', async (orig) => ({ ...(await orig<object>()), useNavigate: () => vi.fn() }))
vi.mock('@/api/hooks/use-stock-counts', () => ({
  useCreateStockCount: mutation, useUpdateStockCount: mutation, useCompleteStockCount: mutation, useCancelStockCount: mutation,
  useCountWarnings: () => ({ data: undefined, isLoading: false }),
}))
// real-domains đã nạp từ test-setup nên không vi.mock được — nhãn nút lưu tuỳ chế độ (Lập phiếu / Lưu tạm).
vi.mock('@/hooks/use-can', () => ({ useSession: () => null }))

import { CountEditorActions } from './count-editor-actions'
import { completionBlockers, groupByDrug, type EditorLine } from './count-editor-groups'
import type { StockCountEditor } from './use-stock-count-editor'

const line = (lotId: string, systemQty: number): EditorLine => ({
  lotId, drugId: 'd1', drugCode: 'D1', drugName: 'Thuốc 1', unitName: 'Viên', lotNumber: lotId, expDate: '2030-01-01', systemQty, unitCost: 10,
})

const setup = (counted: Record<string, string>) => {
  const lines = [line('l1', 4), line('l2', 0)]
  const draftOf = (id: string) => ({ counted: counted[id] ?? '', reason: '' })
  const editor = { lines, draftOf, dirty: true, reason: 'Kiểm định kỳ' } as unknown as StockCountEditor
  const blockers = completionBlockers(groupByDrug(lines, draftOf))
  return render(
    <CountEditorActions count={undefined} editor={editor} branchId='b1' canCount canComplete blockers={blockers} allowNextLeave={() => {}} />
  )
}

describe('CountEditorActions — lô tồn 0 để trống', () => {
  it('chỉ còn lô tồn 0 trống → Hoàn thành và nút lưu bật, không cảnh báo', async () => {
    const s = await setup({ l1: '4' })
    await expect.element(s.getByRole('button', { name: 'Hoàn thành' })).toBeEnabled()
    await expect.element(s.getByRole('button', { name: /Lập phiếu|Lưu tạm/ })).toBeEnabled()
    expect(s.getByText(/chưa nhập số thực tế/).query()).toBeNull()
  })

  it('lô tồn > 0 còn trống → Hoàn thành tắt, báo 1 lô chưa nhập', async () => {
    const s = await setup({})
    await expect.element(s.getByRole('button', { name: 'Hoàn thành' })).toBeDisabled()
    await expect.element(s.getByText('Còn 1 lô chưa nhập số thực tế')).toBeInTheDocument()
  })
})
