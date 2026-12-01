import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { ExcelEmptyBlock } from '@/components/stock-doc/doc-excel-import-ui'
import type { LotGroup } from '@/components/stock-doc/stock-doc-lot-groups'
import { DisposalEditorTable } from './disposal-editor-table'

const GROUP: LotGroup = {
  drugId: 'd1', drugCode: 'SP001', drugName: 'Paracetamol', unitName: 'Viên', noLot: true, total: 2, unitCost: 1000, value: 2000, over: false,
  lots: [{ lotId: 'l1', drugId: 'd1', drugCode: 'SP001', drugName: 'Paracetamol', unitName: 'Viên', lotNumber: 'L1', expDate: '2099-01-01', onHand: 10, qty: 2, over: false }],
}

function Harness({ readOnly = false, initial = [] as LotGroup[] }) {
  const [groups, setGroups] = useState(initial)
  return (
    <DisposalEditorTable
      groups={groups}
      readOnly={readOnly}
      itemNotes={{}}
      highlightId={null}
      onNote={() => {}}
      onTotal={() => {}}
      onLot={() => {}}
      onRemove={() => setGroups([])}
      emptyContent={<ExcelEmptyBlock open={() => {}} busy={false} onTemplate={() => {}} hint='gợi ý' />}
    />
  )
}

describe('DisposalEditorTable phiếu trống', () => {
  it('phiếu mới hiện bảng dòng phiếu + khối Excel, không có danh sách chọn hàng', async () => {
    const { getByText, getByRole } = await render(<Harness />)
    await expect.element(getByText('STT')).toBeVisible()
    await expect.element(getByText('Thêm sản phẩm từ file excel')).toBeVisible()
    await expect.element(getByRole('button', { name: 'Chọn file dữ liệu' })).toBeVisible()
    expect(document.body.textContent).not.toContain('Thêm hàng đã chọn')
    expect(document.querySelector('input[type=checkbox], [role=checkbox]')).toBeNull()
  })

  it('xoá hết hàng quay lại trạng thái trống có khối Excel', async () => {
    const { getByText, getByLabelText } = await render(<Harness initial={[GROUP]} />)
    expect(document.body.textContent).not.toContain('Thêm sản phẩm từ file excel')
    await userEvent.click(getByLabelText('Xoá Paracetamol khỏi phiếu'))
    await expect.element(getByText('Thêm sản phẩm từ file excel')).toBeVisible()
  })

  it('phiếu chỉ xem không hiện khối Excel', async () => {
    await render(<Harness readOnly />)
    expect(document.body.textContent).not.toContain('Thêm sản phẩm từ file excel')
    expect(document.body.textContent).toContain('Chưa có hàng nào trong phiếu')
  })
})
