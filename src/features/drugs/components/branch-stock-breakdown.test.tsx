import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { flexRender, getCoreRowModel, useReactTable, type ExpandedState } from '@tanstack/react-table'
import { Fragment, useState } from 'react'
import type { BranchStockBreakdown, DrugListItem } from '@/api/contract'
import { BranchStockBreakdownTable, branchExpandColumn } from './branch-stock-breakdown'

const branches: BranchStockBreakdown[] = [
  { branchId: 'b1', branchCode: 'CN01', branchName: 'Chi nhánh 1', qtyOnHand: 1200, sellable: 1150, avgCost: 650,
    lastPurchaseCost: 700, soldLast30Days: 900, stockoutDate: '2027-01-05', nearestExpiry: '2027-06-30', minStock: 200, maxStock: 5000 },
  { branchId: 'b2', branchCode: 'CN02', branchName: 'Chi nhánh 2', qtyOnHand: 0, sellable: 0, avgCost: null,
    lastPurchaseCost: 720, soldLast30Days: 0, stockoutDate: null, nearestExpiry: null, minStock: 100, maxStock: null },
]

describe('BranchStockBreakdownTable (dòng con Toàn chuỗi)', () => {
  it('liệt kê từng chi nhánh: mã + tên, tồn, bán được, giá, dự kiến hết, định mức', async () => {
    const s = await render(<BranchStockBreakdownTable branches={branches} seeCost />)
    await expect.element(s.getByText('CN01')).toBeInTheDocument()
    await expect.element(s.getByText(/Chi nhánh 2/)).toBeInTheDocument()
    await expect.element(s.getByText('Bán được')).toBeInTheDocument()
    await expect.element(s.getByText('05/01/2027')).toBeInTheDocument()
    // Hết hàng ở CN02 + giá vốn null → "—", định mức không tối đa → ∞.
    await expect.element(s.getByText('Đã hết')).toBeInTheDocument()
    await expect.element(s.getByText('100 - ∞')).toBeInTheDocument()
    await expect.element(s.getByText('200 - 5.000')).toBeInTheDocument()
    expect(s.getByText('-', { exact: true }).elements()).toHaveLength(1)
  })

  it('không được xem giá → bỏ 2 cột giá', async () => {
    const s = await render(<BranchStockBreakdownTable branches={branches} seeCost={false} />)
    await expect.element(s.getByText('CN01')).toBeInTheDocument()
    await expect.element(s.getByText('Bán được')).toBeInTheDocument()
    expect(s.getByText('Giá vốn').query()).toBeNull()
    expect(s.getByText('Giá nhập cuối').query()).toBeNull()
  })
})

/** Bảng tối thiểu dùng cột ▸ như DrugsTable: dòng con chỉ hiện khi bấm nút. */
function Harness({ rows }: { rows: DrugListItem[] }) {
  const [expanded, setExpanded] = useState<ExpandedState>({})
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: rows, columns: [branchExpandColumn], getRowId: (r) => r.id, state: { expanded },
    onExpandedChange: setExpanded, getCoreRowModel: getCoreRowModel(),
    getRowCanExpand: (r) => Boolean(r.original.branchStock?.branches?.length),
  })
  return (
    <table><tbody>
      {table.getRowModel().rows.map((row) => (
        <Fragment key={row.id}>
          <tr>{row.getVisibleCells().map((c) => <td key={c.id}>{flexRender(c.column.columnDef.cell, c.getContext())}</td>)}</tr>
          {row.getIsExpanded() && row.original.branchStock?.branches && (
            <tr><td><BranchStockBreakdownTable branches={row.original.branchStock.branches} seeCost /></td></tr>
          )}
        </Fragment>
      ))}
    </tbody></table>
  )
}

describe('cột ▸', () => {
  it('bấm ▸ mở/đóng dòng con; hàng không có branches không có nút', async () => {
    const withBranches = { id: 'p1', name: 'Para', branchStock: { branches } } as unknown as DrugListItem
    const noBranches = { id: 'p2', name: 'Khác', branchStock: { branches: [] } } as unknown as DrugListItem
    const s = await render(<Harness rows={[withBranches, noBranches]} />)
    const btn = s.getByRole('button', { name: /Xem tồn 2 chi nhánh của Para/ })
    expect(s.getByRole('button').elements()).toHaveLength(1)
    expect(s.getByText('CN01').query()).toBeNull()
    await userEvent.click(btn)
    await expect.element(s.getByText('CN01')).toBeInTheDocument()
    await userEvent.click(s.getByRole('button', { name: /Ẩn tồn/ }))
    expect(s.getByText('CN01').query()).toBeNull()
  })
})
