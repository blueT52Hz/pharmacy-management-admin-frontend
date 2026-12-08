import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import type { DrugGroup, LotView } from './count-editor-groups'
import { CountEditorTable } from './count-editor-table'

const line = (lotId: string, systemQty: number) => ({
  lotId,
  drugId: 'd1',
  drugCode: 'D1',
  drugName: 'Thuốc',
  unitName: 'Viên',
  lotNumber: lotId,
  expDate: '2030-01-01',
  systemQty,
  unitCost: 10,
})

const lot = (lotId: string, systemQty: number, counted: number | null, diff: number | null, pending: boolean): LotView => ({
  line: line(lotId, systemQty),
  draft: { counted: counted === null ? '' : String(counted), reason: '' },
  counted,
  diff,
  pending,
})

const group = (state: DrugGroup['state'], lots: LotView[]): DrugGroup => ({
  drugId: 'd1',
  drugCode: 'D1',
  drugName: 'Thuốc',
  unitName: 'Viên',
  lots,
  systemQty: 10,
  counted: 2,
  diff: -3,
  diffValue: -30,
  state,
  noLot: false,
})

const renderTable = (groups: DrugGroup[]) =>
  render(
    <CountEditorTable
      groups={groups}
      readOnly={false}
      highlightId={null}
      onLotChange={vi.fn()}
      onLotConfirm={vi.fn()}
      onRemove={vi.fn()}
    />
  )

const reasonInput = () =>
  document.querySelector('input[placeholder="Nhập lý do lệch (cần có để hoàn thành)"]')

describe('CountEditorTable — ô lý do lệch', () => {
  it('nhóm còn Chưa kiểm thì không hiện ô lý do của lô đã lệch', async () => {
    await renderTable([group('uncounted', [lot('l1', 5, 2, -3, false), lot('l2', 5, null, null, true)])])
    expect(reasonInput()).toBeNull()
  })

  it('nhóm Lệch thì hiện ô lý do', async () => {
    await renderTable([group('diff', [lot('l1', 5, 2, -3, false), lot('l2', 5, 5, 0, false)])])
    expect(reasonInput()).not.toBeNull()
  })

  it('Enter trên ô Thực tế gọi onLotConfirm', async () => {
    const onLotConfirm = vi.fn()
    await render(
      <CountEditorTable
        groups={[group('uncounted', [lot('l1', 20, null, null, true)])]}
        readOnly={false}
        highlightId={null}
        onLotChange={vi.fn()}
        onLotConfirm={onLotConfirm}
        onRemove={vi.fn()}
      />
    )
    const input = document.querySelector<HTMLInputElement>('input[data-qty-input]')!
    await userEvent.click(input)
    await userEvent.keyboard('20{Enter}')
    expect(onLotConfirm).toHaveBeenCalledWith('l1')
  })
})
