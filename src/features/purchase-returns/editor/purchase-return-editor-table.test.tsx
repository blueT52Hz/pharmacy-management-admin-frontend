import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { ExcelButton, ExcelEmptyBlock } from '@/components/stock-doc/doc-excel-import-ui'
import { PurchaseReturnEditorTable } from './purchase-return-editor-table'

const noop = () => {}
const table = (p: { readOnly?: boolean; fixedRows?: boolean; withExcel?: boolean }) => (
  <PurchaseReturnEditorTable
    groups={[]} readOnly={!!p.readOnly} fixedRows={!!p.fixedRows} itemNotes={{}} highlightId={null}
    onNote={noop} onQty={noop} onPrice={noop} onRemove={noop}
    emptyContent={p.withExcel ? <ExcelEmptyBlock open={noop} busy={false} onTemplate={noop} hint='gợi ý' /> : undefined}
  />
)

describe('PurchaseReturnEditorTable phiếu trống', () => {
  it('trả nhanh: có khối nhập Excel', async () => {
    const { getByText, getByRole } = await render(table({ withExcel: true }))
    await expect.element(getByText('Thêm sản phẩm từ file excel')).toBeVisible()
    await expect.element(getByRole('button', { name: 'Chọn file dữ liệu' })).toBeVisible()
  })
  it('trả theo phiếu nhập / chỉ xem: không có khối Excel', async () => {
    await render(table({ fixedRows: true }))
    expect(document.body.textContent).not.toContain('Thêm sản phẩm từ file excel')
    expect(document.body.textContent).toContain('Chưa có hàng nào trong phiếu')
  })
})

describe('ExcelButton cạnh ô tìm', () => {
  it('có nút nhỏ thêm hàng từ file', async () => {
    const { getByRole } = await render(<ExcelButton open={noop} busy={false} />)
    await expect.element(getByRole('button', { name: 'Thêm hàng từ file Excel' })).toBeVisible()
  })
})
