import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { PurchaseReturnEditorTable } from './purchase-return-editor-table'

const noop = () => {}
const table = (p: { readOnly?: boolean; fixedRows?: boolean }) => (
  <PurchaseReturnEditorTable
    groups={[]} readOnly={!!p.readOnly} fixedRows={!!p.fixedRows} itemNotes={{}} highlightId={null}
    onNote={noop} onQty={noop} onPrice={noop} onRemove={noop}
  />
)

// Việc nút Excel chỉ hiện ở trả nhanh được kiểm ở cấp trang: purchase-return-editor-page.test.tsx.
describe('PurchaseReturnEditorTable phiếu trống', () => {
  it('trả theo phiếu nhập / chỉ xem: báo chưa có hàng, không có khối Excel', async () => {
    await render(table({ fixedRows: true }))
    expect(document.body.textContent).not.toContain('Thêm sản phẩm từ file excel')
    expect(document.body.textContent).toContain('Chưa có hàng nào trong phiếu')
  })
})
