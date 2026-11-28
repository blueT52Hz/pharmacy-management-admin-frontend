import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table'
import type { GoodsReceiptSummary } from '@/api/contract'
import { buildGoodsReceiptsColumns } from '@/features/goods-receipts/components/goods-receipts-columns'
import { CHAIN_BRANCH_COLUMN_ID, withChainBranchColumn } from './branch-column'
import { BRANCHES } from './chain-view-test-utils'

vi.mock('@/api/hooks/use-branches', () => ({ useBranches: () => ({ data: BRANCHES }) }))

const cols = () => buildGoodsReceiptsColumns({ sort: '-receiptDate', onSort: () => {}, showPaid: false })

describe('withChainBranchColumn — danh sách Phiếu nhập hàng', () => {
  it('không Toàn chuỗi → giữ nguyên cột', () => {
    expect(withChainBranchColumn(cols(), false).map((c) => c.id)).not.toContain(CHAIN_BRANCH_COLUMN_ID)
  })

  it('Toàn chuỗi → cột Chi nhánh đứng đầu (ngay sau ô chọn), không ẩn được', () => {
    const out = withChainBranchColumn(cols(), true)
    expect(out[0].id).toBe('select')
    expect(out[1].id).toBe(CHAIN_BRANCH_COLUMN_ID)
    expect(out[1].enableHiding).toBe(false)
  })

  it('ô Chi nhánh hiện mã + tên', async () => {
    const row = { id: 'r1', code: 'PN1', branchId: 'b2', branchName: 'Chi nhánh 2' } as GoodsReceiptSummary
    function T() {
      const t = useReactTable({ data: [row], columns: withChainBranchColumn(cols(), true), getCoreRowModel: getCoreRowModel() })
      const cell = t.getRowModel().rows[0].getVisibleCells()[1]
      return <div>{flexRender(cell.column.columnDef.cell, cell.getContext())}</div>
    }
    const s = await render(<T />)
    await expect.element(s.getByTestId('chain-branch-cell')).toHaveTextContent('CN002Chi nhánh 2')
  })
})
