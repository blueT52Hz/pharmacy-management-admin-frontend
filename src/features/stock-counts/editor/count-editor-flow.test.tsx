import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import type { StockRow } from '@/api/contract'

const rows: StockRow[] = []
vi.mock('@/api/hooks/use-doc-stock-rows', () => ({
  useDocStockRows: vi.fn(() => ({ data: rows, costs: {}, isLoading: false })),
}))

import { groupByDrug } from './count-editor-groups'
import { CountEditorTable } from './count-editor-table'
import { useStockCountEditor } from './use-stock-count-editor'

const stock = (drugId: string, lotId: string, qty: number): StockRow => ({
  branchId: 'b1',
  drugId,
  drugCode: drugId,
  drugName: drugId,
  baseUnitName: 'Viên',
  qtyOnHand: qty,
  lot: { id: lotId, lotNumber: lotId, expDate: '2030-01-01' } as StockRow['lot'],
})

function Harness({ ids = ['a'] }: { ids?: string[] }) {
  const editor = useStockCountEditor(undefined, 'b1')
  // Chỉ tab Chưa kiểm: dòng phải biến mất khỏi bảng sau khi Enter chốt.
  const shown = groupByDrug(editor.lines, editor.draftOf, editor.isConfirmed).filter((g) => g.state === 'uncounted')
  return (
    <>
      <button type='button' onClick={() => editor.addDrugs(ids)}>
        add
      </button>
      <CountEditorTable
        groups={shown}
        readOnly={false}
        highlightId={null}
        onLotChange={editor.setLot}
        onLotConfirm={editor.confirmLot}
        onRemove={editor.removeDrug}
      />
    </>
  )
}

describe('luồng kiểm kho: gõ số + Enter', () => {
  it('rời khỏi Chưa kiểm sau khi Enter', async () => {
    rows.splice(0, rows.length, stock('a', 'l1', 20))
    const { getByText } = await render(<Harness />)
    await userEvent.click(getByText('add'))
    const input = document.querySelector<HTMLInputElement>('input[data-qty-input]')
    expect(input).not.toBeNull()

    await userEvent.click(input!)
    await userEvent.keyboard('20{Enter}')

    expect(document.querySelector('input[data-qty-input]')).toBeNull()
  })

  it('Enter nhảy sang ô của hàng kế tiếp khi dòng hiện tại rời tab', async () => {
    rows.splice(0, rows.length, stock('a', 'l1', 20), stock('b', 'l2', 5))
    const { getByText } = await render(<Harness ids={['a', 'b']} />)
    await userEvent.click(getByText('add'))
    const first = document.querySelector<HTMLInputElement>('input[data-qty-input="l1"]')!
    await userEvent.click(first)
    await userEvent.keyboard('20{Enter}')

    expect(document.activeElement?.getAttribute('data-qty-input')).toBe('l2')
  })
})
